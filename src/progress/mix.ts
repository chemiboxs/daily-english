import { Dictionary, dictionaries, findList } from '../dictionaries';
import { getRules } from '../modes';
import { SECTIONS, getSectionLists } from '../sections';
import { createForLearning } from '../talks';
import { findGap, pickVerbSentence } from '../sentences';
import { VerbForm, Word } from '../types/vocabulary';
import { isClearlyDifferent } from '../utils/answer';
import { SentencePart } from '../utils/gap';
import { shuffle } from '../utils/shuffle';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { collectDifficult } from './difficult';
import { getStartedIds } from './exercises';
import { getToday, loadProgress } from './progress';
import { ReviewItem, collectDue } from './review';

export const MIX_SIZE = 10;
const MAX_AGAIN = 3;
const MAX_DUE = 4;
/** With fewer started entries there is nothing to mix yet. */
export const MIN_STARTED = 5;
const DAY_KEY = 'mixedOn';
export const MIX_KEY = 'mix';
const CLEAR_FORMS: { form: VerbForm; sign: RegExp }[] = [
  { form: 'participle', sign: /\b(have|has|had)\b|['’]ve\b/i },
  { form: 'past', sign: /\b(yesterday|last|ago)\b/i },
];

/** An answer to type. It counts like the daily review if the word is due, and like extra practice if not. */
interface TypeQuestion extends ReviewItem {
  kind: 'type';
  isDue: boolean;
}

/** An answer to tap. It is easier than typing, so it changes neither the learned words nor their review dates. */
export interface ChooseQuestion {
  kind: 'choose';
  dictionary: Dictionary;
  id: string;
  title: string;
  /** What happens, before a line of a conversation. */
  situation?: string;
  ukrainian?: string;
  parts?: SentencePart[];
  options: string[];
  answer: string;
  /** Read aloud after the answer. */
  speech: string;
  /** Shown after a wrong answer, in Ukrainian. */
  tip?: string;
}

export type MixQuestion = TypeQuestion | ChooseQuestion;

const isTyped = ({ mode }: Dictionary) => mode === 'words' || mode === 'phrases';
const keyOf = ({ dictionary, id }: { dictionary: Dictionary; id: string }) => `${dictionary.mode}:${id}`;
const pick = <T>(items: T[]): T | undefined => shuffle(items)[0];

/** Tricky words and words to review. Groups with several answers stay in the daily review. */
const collectForTyping = (): { again: TypeQuestion[]; due: TypeQuestion[] } => {
  const allDue = collectDue().filter(({ dictionary, isMissed }) => isTyped(dictionary) && !isMissed);
  const dueKeys = new Set(allDue.map(keyOf));
  const again = collectDifficult()
    .filter(({ dictionary }) => isTyped(dictionary))
    .slice(0, MAX_AGAIN)
    .map((item): TypeQuestion => ({ ...item, kind: 'type', isDue: dueKeys.has(keyOf(item)) }));
  const taken = new Set(again.map(keyOf));
  const due = shuffle(allDue.filter(item => !taken.has(keyOf(item))))
    .slice(0, MAX_DUE)
    .map((item): TypeQuestion => ({ ...item, kind: 'type', isDue: true }));
  return { again, due };
};

const fromWords = (words: Word[], word: Word) => {
  const others: Word[] = [];
  for (const other of shuffle(words)) {
    if ([word, ...others].every(chosen => isClearlyDifferent(chosen, other))) others.push(other);
    if (others.length === 2) break;
  }
  return shuffle([word, ...others]).map(({ english }) => english);
};

const fromGroup = (words: { english: string; phrases: string[] }[]) => {
  const word = pick(words)!;
  const phrase = pick(word.phrases)!;
  return {
    title: 'Which word fits?',
    parts: findGap(phrase, word.english)?.parts,
    options: words.map(({ english }) => english),
    answer: word.english,
    speech: phrase,
  };
};

/** Undefined if this entry has nothing to choose from: "cut, cut, cut". */
export const createChoice = (dictionary: Dictionary, id: string): ChooseQuestion | undefined => {
  const base = { kind: 'choose' as const, dictionary, id };
  if (dictionary.mode === 'prepositions' || dictionary.mode === 'mixups') {
    const group = dictionary.mode === 'mixups' ? dictionary.items.find(item => item.id === id) : dictionary.items.find(item => item.id === id);
    const question = group && fromGroup(group.words);
    return question?.parts && { ...base, ...question, tip: group?.tip };
  }
  if (dictionary.mode === 'talk') {
    const set = dictionary.items.find(item => item.id === id);
    const question = set && createForLearning(set)[0];
    if (!question) return undefined;
    const { talk, kind, options, line, reply } = question;
    return kind === 'meaning'
      ? { ...base, title: 'What does it mean?', parts: [{ text: talk.english, isGap: false }], options, answer: talk.meaning, speech: talk.english, tip: talk.ukrainian }
      : { ...base, title: 'Which answer fits?', situation: talk.choice.situation, parts: [{ text: line, isGap: false }], options, answer: reply, speech: reply, tip: talk.tip ?? `“${talk.english}”: ${talk.ukrainian}` };
  }
  if (dictionary.mode === 'irregular') {
    const verb = dictionary.items.find(item => item.id === id);
    if (!verb) return undefined;
    const options = shuffle([...new Set([verb.base, verb.past, verb.participle])]);
    if (options.length < 2) return undefined;
    // Only sentences in which one form is right: with "have" the third one, with "yesterday" the past
    const [found] = shuffle(CLEAR_FORMS).flatMap(({ form, sign }) => {
      const sentence = pickVerbSentence(verb, form);
      return sentence && sign.test(sentence.phrase) ? [{ sentence, answer: verb[form] }] : [];
    });
    if (!found) return undefined;
    const { sentence, answer } = found;
    return { ...base, title: 'Which form fits?', parts: sentence.parts, options, answer, speech: sentence.speech, tip: `${verb.ukrainian}: ${verb.base}, ${verb.past}, ${verb.participle}` };
  }
  const word = dictionary.items.find(item => item.id === id);
  if (!word) return undefined;
  const options = fromWords(dictionary.items, word);
  if (options.length < 2) return undefined;
  return { ...base, title: 'Which one is it in English?', ukrainian: word.ukrainian, options, answer: word.english, speech: word.english };
};

/** Only what the learner has begun or learned, so that nothing in the mix is quite new. */
const collectStarted = (lists: Dictionary[]): { dictionary: Dictionary; id: string }[] =>
  lists.flatMap(dictionary => getStartedIds(dictionary).map(id => ({ dictionary, id })));

export const countForMix = (): number =>
  collectStarted(dictionaries.filter(({ mode }) => getRules(mode).isReviewed)).length;

/** Ten questions from everything that was started: tricky words, words to review, and the rest from one kind of list after another. */
export const createMix = (): MixQuestion[] => {
  const { again, due } = collectForTyping();
  const questions: MixQuestion[] = [...again, ...due];
  const taken = new Set(questions.map(keyOf));
  // Letters stay in their section. "Everyday talk" is asked in its own way, so it takes turns with the other phrases
  const kinds = SECTIONS.flatMap(({ id, modes }) =>
    modes.filter(mode => getRules(mode).isReviewed).map(mode => getSectionLists(id).filter(dictionary => dictionary.mode === mode))
  );
  const pools = shuffle(kinds).map(lists => shuffle(collectStarted(lists).filter(item => !taken.has(keyOf(item)))));
  while (questions.length < MIX_SIZE && pools.some(pool => pool.length > 0)) {
    for (const pool of pools) {
      let question: ChooseQuestion | undefined;
      while (!question && pool.length > 0) {
        const { dictionary, id } = pool.pop()!;
        question = createChoice(dictionary, id);
      }
      if (question && questions.length < MIX_SIZE) questions.push(question);
    }
  }
  return shuffle(questions);
};

export interface Mix {
  day: number;
  /** Questions still to answer; the first one is on the screen. */
  queue: MixQuestion[];
  total: number;
  /** Entries that were not right at once. They come up again at the end. */
  missed: { mode: string; id: string; english: string }[];
  /** Changes with every answer. */
  step: number;
}

/** A mix that is not finished stays for the rest of the day. */
export const saveMix = (mix: Mix | null): void => {
  if (!mix || mix.queue.length === 0) return removeStorage(MIX_KEY);
  const queue = mix.queue.map(question => ({ ...question, dictionary: question.dictionary.name }));
  writeStorage(MIX_KEY, JSON.stringify({ ...mix, queue }));
};

export const loadMix = (): Mix | null => {
  try {
    const saved = JSON.parse(readStorage(MIX_KEY) ?? 'null');
    if (saved?.day !== getToday() || !Array.isArray(saved.missed) || ![saved.total, saved.step].every(Number.isInteger)) return null;
    const queue = saved.queue.map((question: { dictionary: string; id: string }) => {
      const dictionary = findList(question.dictionary);
      // A list may have changed with an update of the app
      if (!dictionary?.ids.includes(question.id)) throw new Error('Unknown question');
      return { ...question, dictionary };
    });
    return { ...saved, queue };
  } catch {
    return null;
  }
};

/** Some of its words were marked with "I know it" or reset since the mix was started. */
export const dropFromMix = (mix: Mix, isDropped: (question: MixQuestion) => boolean): Mix => {
  const queue = mix.queue.filter(question => !isDropped(question));
  if (queue.length === mix.queue.length) return mix;
  // It is out of the total, so it must not count as missed either
  const gone = new Set(mix.queue.filter(isDropped).map(keyOf));
  return { ...mix, queue, total: mix.total - mix.queue.length + queue.length, missed: mix.missed.filter(({ mode, id }) => !gone.has(`${mode}:${id}`)) };
};

export const isKnownNow = ({ dictionary, id }: MixQuestion): boolean => loadProgress(dictionary.name).known.includes(id);

export const isMixedToday = (): boolean => readStorage(DAY_KEY) === String(getToday());
export const markMixed = (): void => writeStorage(DAY_KEY, String(getToday()));

/** For "Reset progress". */
export const clearMixDay = (): void => removeStorage(DAY_KEY);
