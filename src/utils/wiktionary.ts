/**
 * Words are explained in simple English by Simple English Wiktionary. It has few phrases, so those come from the large
 * English Wiktionary. Both are free, without a key, and may be called from any site. Only the word or phrase is sent.
 */
const API = 'https://simple.wiktionary.org/w/api.php';
const PHRASES_API = 'https://en.wiktionary.org/api/rest_v1/page/definition/';
const TIMEOUT = 8000;
const MAX_KINDS = 3;
const MAX_SENSES = 3;

/** Vulgar and similar senses are left out. */
const UNSUITABLE = /\b(vulgar|offensive|slang|taboo|swear|sex\w*|penis|vagina|breasts?|drugs?|prostitut\w*|genital\w*)\b/i;
const GRAMMAR_NOTE =
  /^(\((?:usually |often |sometimes )?(?:countable|uncountable|transitive|intransitive|plural|singular|linking verb|[ ,;&/]|and|or|usually)+\)\s*)+/i;
const SPECIALIST = /^\([^)]*\b(?:nautical|computing|military|physics|mathematics|law|medicine|archaic|obsolete|dated)\b/i;
/** "The past participle of come", "Antonym: go": the card has the basic form already. */
const FORM_OF = /^the (?:\w+ )*(?:form|tense|participle|plural|singular) (?:form )?of\b/i;
const NOT_AN_EXAMPLE = /^(?:synonym|antonym|see also|usage)/i;
const OTHER_SECTIONS = /pronunciation|homophone|synonym|antonym|related|see also|reference|etymology|spelling|symbol|abbreviation/i;

export interface Explanation {
  /** "Noun", "Verb" */
  kind: string;
  senses: { text: string; example?: string }[];
}

export const WIKTIONARIES = { word: 'Simple English Wiktionary', phrase: 'Wiktionary' };

/** `explanations` is empty if the dictionary does not have the word. */
interface Found {
  explanations: Explanation[];
  url: string;
  /** Set for a form that is explained only as "plural of child". */
  base?: string;
}

const getText = (element: Element): string => (element.textContent ?? '').replace(/\s+/g, ' ').trim();

const parseSense = (item: Element) => {
  const example = [...item.querySelectorAll('dd, ul > li')].map(getText).find(text => text && !NOT_AN_EXAMPLE.test(text));
  const copy = item.cloneNode(true) as Element;
  copy.querySelectorAll('dl, ul, ol, table, style, sup').forEach(element => element.remove());
  return { full: getText(copy), example };
};

/** Takes only plain text out of the page: nothing of its HTML gets into the app. */
export const parseExplanations = (html: string): Explanation[] => {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const explanations: Explanation[] = [];
  let kind = '';
  for (const element of page.querySelectorAll('h2, h3, h4, ol')) {
    if (element.tagName !== 'OL') {
      kind = getText(element);
      continue;
    }
    if (!kind || OTHER_SECTIONS.test(kind) || element.parentElement?.closest('ol, ul, dl')) continue;
    const senses = [...element.children]
      .map(parseSense)
      .filter(
        ({ full, example = '' }) => full && !SPECIALIST.test(full) && !UNSUITABLE.test(`${full} ${example}`)
      )
      .map(({ full, example }) => ({ text: full.replace(GRAMMAR_NOTE, ''), example }))
      .filter(({ text }) => !FORM_OF.test(text))
      .slice(0, MAX_SENSES);
    if (senses.length > 0) explanations.push({ kind, senses });
    kind = '';
  }
  return explanations.slice(0, MAX_KINDS);
};

const loaded = new Map<string, Found>();
const load = (url: string) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT), referrerPolicy: 'no-referrer' });

/** "Plural of child" -> "child" */
const findBaseName = (html: string, word: string): string | undefined => {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const names = [...page.querySelectorAll('ol > li')].map(item => parseSense(item).full.replace(GRAMMAR_NOTE, ''));
  const name = names.find(text => FORM_OF.test(text))?.match(/\bof (?:the (?:word|verb|noun|adjective) )?["“]?([a-z]+)/i)?.[1];
  return name !== word ? name : undefined;
};

/** The word, or else its name with a capital letter, "London", or its basic form. Throws if the dictionary cannot be reached. */
export const loadExplanations = async (word: string): Promise<Found> => {
  const found = await loadPage(word);
  if (found.explanations.length > 0) return found;
  const others = [word[0].toUpperCase() + word.slice(1), ...(found.base ? [found.base] : [])].filter(name => name !== word);
  for (const name of others) {
    const other = await loadPage(name);
    if (other.explanations.length > 0) return other;
  }
  return found;
};

const loadPage = async (word: string): Promise<Found> => {
  const known = loaded.get(word);
  if (known) return known;
  const query = new URLSearchParams({
    action: 'parse',
    page: word,
    prop: 'text',
    redirects: '1',
    disabletoc: '1',
    disableeditsection: '1',
    format: 'json',
    formatversion: '2',
    origin: '*',
  });
  const response = await load(`${API}?${query}`);
  if (!response.ok) throw new Error(`Wiktionary answered ${response.status}`);
  const answer = (await response.json()) as { parse?: { text?: string }; error?: { code?: string } };
  if (answer.error && answer.error.code !== 'missingtitle') throw new Error(`Wiktionary: ${answer.error.code}`);
  const found = {
    explanations: parseExplanations(answer.parse?.text ?? ''),
    url: `https://simple.wiktionary.org/wiki/${encodeURIComponent(word)}`,
    base: findBaseName(answer.parse?.text ?? '', word),
  };
  loaded.set(word, found);
  return found;
};

/** The names a phrase can have in the dictionary: "make up your mind" is "make up one's mind" there. */
export const getPhraseNames = (phrase: string): string[] => {
  const general = phrase.replace(/\b(?:yourself|myself)\b/g, 'oneself').replace(/\b(?:your|my)\b/g, "one's");
  const shorter = [phrase, general].map(name => name.replace(/^(?:be|have|get|not|an?|the|do) /, ''));
  const names = [
    phrase,
    general,
    // One word alone would mean something else: "get home" is not "home"
    ...shorter.filter(name => name.includes(' ')),
    general.replace(/\bone's\b/, "someone's"),
    general.replace(/\b(?:someone|something) /, ''),
  ];
  return [...new Set(names)];
};

/** "Used other than figuratively or idiomatically": says nothing about the phrase. */
const NO_MEANING = /^used other than/i;

const getPlainText = (html: string): string => {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  body.querySelectorAll('style, sup').forEach(element => element.remove());
  return getText(body);
};

interface Definitions {
  en?: { partOfSpeech: string; definitions: { definition: string; examples?: string[] }[] }[];
}

/** Like loadExplanations, for a phrase. */
export const loadPhraseExplanations = async (phrase: string): Promise<Found> => {
  const key = `phrase: ${phrase}`;
  const known = loaded.get(key);
  if (known) return known;
  let found: Found = { explanations: [], url: '' };
  for (const name of getPhraseNames(phrase)) {
    const page = encodeURIComponent(name.replace(/ /g, '_'));
    const response = await load(PHRASES_API + page);
    if (response.status === 404) continue;
    if (!response.ok) throw new Error(`Wiktionary answered ${response.status}`);
    const explanations = (((await response.json()) as Definitions).en ?? [])
      .map(({ partOfSpeech, definitions }) => ({
        kind: partOfSpeech,
        senses: definitions
          .map(({ definition, examples = [] }) => ({
            text: getPlainText(definition),
            // Many are quotes from books: the shortest is the easiest
            example: examples.map(getPlainText).filter(Boolean).sort((a, b) => a.length - b.length)[0],
          }))
          .filter(({ text, example = '' }) => text && !NO_MEANING.test(text) && !UNSUITABLE.test(`${text} ${example}`))
          .slice(0, MAX_SENSES),
      }))
      .filter(({ senses }) => senses.length > 0)
      .slice(0, MAX_KINDS);
    if (explanations.length === 0) continue;
    found = { explanations, url: `https://en.wiktionary.org/wiki/${page}` };
    break;
  }
  loaded.set(key, found);
  return found;
};
