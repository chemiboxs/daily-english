import { Dictionary, dictionaries, getAllListEntries, getListEntries } from './dictionaries';
import { GRAMMAR, getTopicTexts } from './grammar';
import { findWord } from './lookup';
import type { EntryKey } from './progress/history';
import { ListEntry, Mode } from './types/vocabulary';
import { acceptedAnswers } from './utils/answer';
import { splitWords } from './utils/lookup';
import { getDistance, hasFromWordStart, hasWholeWords, normalize, switchKeyboard } from './utils/search';

export interface AnyEntry {
  /** Missing for a word that only stands in the sentences: it is not practiced. */
  key?: EntryKey;
  entry: ListEntry;
}

const MODES: Mode[] = ['words', 'phrases', 'irregular', 'mixups', 'talk', 'prepositions'];
/** A frequent word like "the" stands in thousands of sentences. */
const MAX_SENTENCES = 3;

/** "Kyiv" and "Monday" always have a capital letter. At the beginning of a sentence every word has one, so that place says nothing. */
const isSentenceStart = (sentence: string, start: number): boolean => /(?:^|[.!?:…—–-])[\s"“”‘’'()]*$/.test(sentence.slice(0, start));

/** Common words that stand only in names: "Captain Potato". */
const NOT_NAMES = new Set(['captain']);

/** Where a sentence stands: in a list or in a topic of Grammar. */
export interface SentenceOrigin {
  list?: string;
  /** The entry it is an example of. */
  english?: string;
  topic?: string;
  /** A statement to judge as true or false, and it is false. */
  isFalse?: boolean;
}

export interface AnySentence extends SentenceOrigin {
  phrase: string;
}

/** The sentences that the word lists do not show: the lists have only the first ones of each word. */
const getMoreSentences = (dictionary: Dictionary): AnySentence[] => {
  const list = dictionary.name;
  if (dictionary.mode === 'mixups' || dictionary.mode === 'prepositions') {
    return dictionary.items.flatMap(item => {
      const english = item.words.map(word => word.english).join(' / ');
      return [
        ...item.words.flatMap(({ phrases }) => phrases.map(phrase => ({ phrase, list, english }))),
        ...('facts' in item ? item.facts.map(({ text, isTrue }) => ({ phrase: text, list, isFalse: !isTrue })) : []),
      ];
    });
  }
  if (dictionary.mode === 'talk') {
    return dictionary.items.flatMap(({ items }) =>
      items.flatMap(({ english, talks, choice }) =>
        [...talks, choice].flatMap(({ line, reply }) => [{ phrase: line, list, english }, { phrase: reply, list, english }])
      )
    );
  }
  if (dictionary.mode === 'shadowing') {
    return dictionary.items.flatMap(({ easy, original }) => [...easy, ...original].map(phrase => ({ phrase, list })));
  }
  return [];
};

const getGrammarSentences = (): AnySentence[] =>
  GRAMMAR.flatMap(topic => getTopicTexts(topic).spoken.map(phrase => ({ phrase, topic: topic.id })));

const collect = (): { entries: AnyEntry[]; sentences: AnySentence[] } => {
  const taught = MODES.flatMap(mode =>
    getAllListEntries(mode).map((entry): AnyEntry => ({ key: `${mode}:${entry.id}`, entry }))
  );
  const known = new Set(taught.map(({ entry }) => entry.english.toLowerCase()));
  const sentences = new Map<string, string[]>();
  const names = new Map<string, string>();
  const common = new Set<string>();
  // The same sentence can stand in several lists: the first one is enough to find it
  const origins = new Map<string, { list: string; english: string }>();
  for (const dictionary of dictionaries) {
    for (const { english, phrases = [] } of getListEntries(dictionary)) {
      for (const phrase of phrases) if (!origins.has(phrase)) origins.set(phrase, { list: dictionary.name, english });
    }
  }
  for (const phrase of origins.keys()) {
    for (const { text, isWord, start } of splitWords(phrase)) {
      const word = text.toLowerCase().replace(/’/g, "'");
      if (!isWord || known.has(word)) continue;
      if (text[0] === word[0]) common.add(word);
      else if (!isSentenceStart(phrase, start)) names.set(word, text.replace(/’/g, "'"));
      const own = sentences.get(word) ?? [];
      if (own.length < MAX_SENTENCES && !own.includes(phrase)) own.push(phrase);
      sentences.set(word, own);
    }
  }
  const others = [...sentences].map(([word, phrases]): AnyEntry => {
    const { base, ukrainian = '' } = findWord(word);
    return {
      entry: {
        id: `sentence ${word}`,
        english: (!common.has(word) && !NOT_NAMES.has(word) && names.get(word)) || word,
        speech: word,
        ukrainian: base && ukrainian ? `${ukrainian} (${base})` : ukrainian,
        phrases,
        examplesOf: Object.fromEntries(phrases.map(phrase => [phrase, origins.get(phrase)!])),
      },
    };
  });
  const all = new Map<string, AnySentence>([...origins].map(([phrase, origin]) => [phrase, { phrase, ...origin }]));
  for (const sentence of [...dictionaries.flatMap(getMoreSentences), ...getGrammarSentences()]) {
    if (!all.has(sentence.phrase)) all.set(sentence.phrase, sentence);
  }
  return {
    entries: [...taught, ...others].sort((a, b) => a.entry.english.localeCompare(b.entry.english, 'en')),
    sentences: [...all.values()],
  };
};

/** The separate meanings or forms: "дивитися" for "watch", "went" for "go / went / gone". */
const getParts = ({ english, ukrainian }: ListEntry): string[] => [
  ...english.split('/').map(normalize),
  ...ukrainian.replace(/\([^)]*\)/g, ' ').split(/[;,/]/).filter(part => !/[a-z]/i.test(part)).map(normalize).filter(Boolean),
];

/** Everything as it is compared. It is made once, when the search is opened for the first time. */
const createIndex = () => {
  const { entries, sentences } = collect();
  const index = {
    entries: entries.map(item => {
      // A translation can explain with English words, "give up — здаватися", which are not its own
      const translation = normalize(item.entry.ukrainian).split(' ').filter(word => !/[a-z]/.test(word)).join(' ');
      const own = [normalize(item.entry.english), translation].filter(Boolean);
      const others = [...(item.entry.alternatives ?? []), ...(item.entry.british ?? [])].map(name => ({ name, text: normalize(name) }));
      // "give me a chance" for "give someone a chance"
      const names = [...new Set([...own, ...acceptedAnswers(item.entry).map(normalize)])];
      const words = names.map(name => name.split(' '));
      return { item, own, others, names, words, parts: getParts(item.entry) };
    }),
    sentences: sentences.map(sentence => {
      const text = normalize(sentence.phrase);
      return { sentence, text, words: text.split(' ') };
    }),
  };
  const words = new Set([...index.entries.flatMap(({ words }) => words.flat()), ...index.sentences.flatMap(({ words }) => words)]);
  const bases = new Map([...words].map(word => [word, findWord(word).base ?? word]));
  return { ...index, bases };
};

let index: ReturnType<typeof createIndex> | undefined;
const getIndex = () => (index ??= createIndex());

/** For each word of the search all words that are taken for it: its other forms, and "don't" for "dont". The last word may be unfinished. */
const findForms = (query: string): Set<string>[] => {
  const { bases } = getIndex();
  return query.split(' ').map((typed, position, { length }) => {
    const base = bases.get(typed) ?? findWord(typed).base ?? typed;
    const isUnfinished = position === length - 1 && typed.length >= 3;
    return new Set(
      [...bases].filter(([word, own]) => own === base || word.replace(/'/g, '') === typed || (isUnfinished && word.startsWith(typed))).map(([word]) => word)
    );
  });
};
const hasForms = (words: string[], forms: Set<string>[]): boolean => forms.every(set => words.some(word => set.has(word)));

/** How well an entry fits, the best first. */
const EXACT = 0;
/** One of its meanings or forms is the text. */
const PART = 1;
const WHOLE_WORDS = 2;
const BEGINNING = 3;
const OTHER_FORMS = 4;
const INSIDE_WORDS = 5;
const NONE = 6;
/** "in" stands inside hundreds of words. */
const MIN_INSIDE = 3;

const rank = (names: string[], words: string[][], query: string, forms: Set<string>[]): number =>
  names.includes(query)
    ? EXACT
    : names.some(name => hasWholeWords(name, query))
      ? WHOLE_WORDS
      : names.some(name => hasFromWordStart(name, query))
        ? BEGINNING
        : words.some(own => hasForms(own, forms))
          ? OTHER_FORMS
          : query.length >= MIN_INSIDE && names.some(name => name.includes(query))
            ? INSIDE_WORDS
            : NONE;

export interface FoundEntry extends AnyEntry {
  /** The other accepted answer that was found: "colour" for "color". */
  via?: string;
}

export interface FoundSentence extends AnySentence {
  /** Where the found words begin in the sentence. */
  marked: number[];
}

export interface Found {
  /** The text itself. */
  exact: FoundEntry[];
  others: FoundEntry[];
  /** Only a part of another word: "location" for "cat", and "caterpillar" too if there is a "cat". */
  inside: FoundEntry[];
  sentences: FoundSentence[];
  /** Words that look like the text, if the text itself was not found. */
  closest: AnyEntry[];
  /** The same keys on the other keyboard, if only that was found. */
  switched?: string;
}

const MAX_CLOSEST = 8;

const findClosest = (query: string): AnyEntry[] => {
  const typed = query.split(' ');
  return getIndex()
    .entries.map(({ item, own, others, parts }) => {
      const texts = [own[0], ...others.map(({ text }) => text), ...parts];
      // "дякую тобі": one of the words is there
      const isOneWord = typed.length > 1 && typed.some(word => word.length > 3 && texts.includes(word));
      const distance = Math.min(isOneWord ? 3 : Infinity, ...texts.map(text => getDistance(query, text)));
      // What is taught comes before words that only stand in sentences
      return { item, distance: item.key ? distance : distance + 0.5 };
    })
    .filter(({ distance }) => distance < Infinity)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, MAX_CLOSEST)
    .map(({ item }) => item);
};

/** The place of each found word: the words that stand together, or else each word of the search in any form. */
const findMarked = (phrase: string, query: string, forms: Set<string>[]): number[] => {
  const words = splitWords(phrase).flatMap(({ text, start }) =>
    normalize(text)
      .split(' ')
      .filter(Boolean)
      .map(word => ({ word, start }))
  );
  const typed = query.split(' ');
  const isWhole = hasWholeWords(normalize(phrase), query);
  const together = words.flatMap((_, first) => {
    const run = words.slice(first, first + typed.length);
    const isFound = run.length === typed.length && run.every(({ word }, i) => (i === typed.length - 1 && !isWhole ? word.startsWith(typed[i]) : word === typed[i]));
    return isFound ? run : [];
  });
  return (together.length > 0 ? together : words.filter(({ word }) => forms.some(set => set.has(word)))).map(({ start }) => start);
};

const searchSentences = (query: string, forms: Set<string>[]): FoundSentence[] => {
  const { sentences, bases } = getIndex();
  const isOneWord = forms.length === 1;
  const base = bases.get(query);
  const whole: AnySentence[] = [];
  /** "cats" for "cat" */
  const near: AnySentence[] = [];
  /** "catch" for "cat", which may be unfinished */
  const begun: AnySentence[] = [];
  const apart: AnySentence[] = [];
  for (const { sentence, text, words } of sentences) {
    if (hasWholeWords(text, query)) whole.push(sentence);
    else if (hasFromWordStart(text, query))
      (isOneWord && base && words.some(word => word.startsWith(query) && bases.get(word) === base) ? near : begun).push(sentence);
    else if (hasForms(words, forms)) apart.push(sentence);
  }
  // Short sentences are the easiest to read
  const sort = (group: AnySentence[]) => group.sort((a, b) => a.phrase.length - b.phrase.length);
  // One word is found as it was typed. Other words that begin with it, or its other forms, help only if there is nothing else
  const isFound = isOneWord && whole.length + near.length > 0;
  const found = [
    ...sort(whole),
    ...sort(near),
    ...(isFound ? [] : sort(begun)),
    ...(isFound || (isOneWord && begun.length > 0) ? [] : sort(apart)),
  ];
  return found.map(sentence => ({
    ...sentence,
    // Only what is shown needs it
    get marked() {
      return findMarked(sentence.phrase, query, forms);
    },
  }));
};

/** What stands between the parts of a phrasal verb: "take it off". */
const BETWEEN = / (?:it|them|him|her|me|you|us|this|that)(?= .)/;

const search = (text: string): Found => {
  const query = normalize(text);
  if (query === '') return { exact: [], others: text.trim() === '' ? getIndex().entries.map(({ item }) => item) : [], inside: [], sentences: [], closest: [] };
  // "a dog" and "to go" find "dog" and "go", "listen to" finds "listen", and "take it off" finds "take off"
  const queries = [query, query.replace(/^(?:to|an?|the) (?=.)/, ''), query.replace(/ to$/, ''), query.replace(BETWEEN, '')]
    .filter((text, i, texts) => texts.indexOf(text) === i)
    .map(text => ({ text, forms: findForms(text) }));

  const found = getIndex()
    .entries.map(({ item, own, others, names, words, parts }) => {
      const first = Math.min(...queries.map(({ text }) => parts.indexOf(text)).filter(position => position >= 0));
      const ranked = Math.min(...queries.map(({ text, forms }) => rank(names, words, text, forms)));
      const place = first < Infinity ? Math.min(ranked, PART) : ranked;
      const isNamed = (texts: string[]) => queries.some(({ text, forms }) => rank(texts, texts.map(name => name.split(' ')), text, forms) <= place);
      const via = place === NONE || place === PART || isNamed(own) ? undefined : others.find(({ text }) => isNamed([text]))?.name;
      return { place, first, item: via ? { ...item, via } : item };
    })
    .filter(({ place }) => place !== NONE)
    // The first meaning says the most, and what is taught comes before words that only stand in sentences
    .sort((a, b) => a.place - b.place || (a.place === PART ? a.first - b.first : 0) || Number(!a.item.key) - Number(!b.item.key));
  const isFound = found[0]?.place === EXACT;
  const isPart = (place: number) => place === INSIDE_WORDS || (isFound && place === BEGINNING);
  const pick = (isPicked: (place: number) => boolean) => found.filter(({ place }) => isPicked(place)).map(({ item }) => item);

  const sentences = searchSentences(query, queries[0].forms);
  const isMissing = sentences.length === 0 && found.every(({ place }) => place === INSIDE_WORDS);
  return {
    exact: pick(place => place === EXACT),
    others: pick(place => place !== EXACT && !isPart(place)),
    inside: pick(isPart),
    sentences,
    closest: isMissing ? findClosest(query) : [],
  };
};

const isEmpty = ({ exact, others, inside, sentences }: Found) => exact.length + others.length + inside.length + sentences.length === 0;

/** Finds words, phrases and sentences. Without a text it is the list of all words. */
export const searchEverything = (text: string): Found => {
  const found = search(text);
  if (!isEmpty(found) || found.closest.length > 0) return found;
  const switched = switchKeyboard(text.trim());
  const other = search(switched);
  return isEmpty(other) ? found : { ...other, switched };
};
