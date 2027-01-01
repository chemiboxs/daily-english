import type { Word } from '../types/vocabulary';

/** Makes typed text comparable: phone keyboards insert curly quotes, long dashes and extra spaces. */
const normalizeAnswer = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

export const matchesAnswer = (input: string, accepted: string[]): boolean => {
  const typed = normalizeAnswer(input);
  return typed !== '' && accepted.some(answer => normalizeAnswer(answer) === typed);
};

/** Said after a wrong answer. Cyrillic letters are not a spelling mistake. */
export const describeWrong = (input: string, message: string): string =>
  /\p{Script=Cyrillic}/u.test(input) ? 'Switch to the English keyboard.' : message;

/** "was" and "were" are both the past of "be", but only one of them fits a sentence. "Learned" and "learnt" both do. */
export const fitsSubject = (input: string, form: string, sentence: { parts: { text: string; isGap: boolean }[] } | undefined): boolean =>
  form !== 'was / were' || !sentence || matchesAnswer(input, [form, ...sentence.parts.filter(({ isGap }) => isGap).map(({ text }) => text)]);

/** A verb form can hold several variants: "learned / learnt" accepts "learned", "learnt" or the whole text. */
export const matchesVerbForm = (input: string, form: string): boolean =>
  matchesAnswer(input, [form, ...form.split('/')]);

/** What may be typed for "someone" in "give someone a chance". It may also be left out. */
const FILLERS = ['', 'somebody', 'me', 'you', 'him', 'her', 'it', 'us', 'them'];
/** The same for "someone's" in "pull someone's leg". */
const POSSESSIVE_FILLERS = ["somebody's", 'my', 'your', 'his', 'her', 'our', 'their'];

const fillPlaceholder = (answer: string): string[] => {
  // Only inside a phrase: "someone's" and "someone" are also words of their own
  if (/ someone's|someone's /.test(answer)) {
    return [answer, ...POSSESSIVE_FILLERS.map(filler => answer.replace("someone's", filler))];
  }
  const placeholder = / (?:someone|something)\b/;
  if (!placeholder.test(answer)) return [answer];
  return [answer, ...FILLERS.map(filler => answer.replace(placeholder, filler && ` ${filler}`))];
};

/** Every answer that counts as correct for a word, whatever sentences are shown. */
export const acceptedAnswers = (word: Word): string[] =>
  [word.english, ...(word.alternatives ?? []), ...(word.british ?? [])].flatMap(fillPlaceholder);

/** False if one could be taken for the other: the same translation, or an answer that is right for both. */
export const isClearlyDifferent = (a: Word, b: Word): boolean =>
  a.ukrainian.toLowerCase() !== b.ukrainian.toLowerCase() &&
  !matchesAnswer(a.english, acceptedAnswers(b)) &&
  !matchesAnswer(b.english, acceptedAnswers(a));

/** The other accepted words, for example "restroom, toilet (Br)". Leaves out the word that was typed. */
export const describeOtherAnswers = (word: Word, typed: string): string =>
  [
    ...[word.english, ...(word.alternatives ?? [])].map(text => ({ text, label: text })),
    ...(word.british ?? []).map(text => ({ text, label: `${text} (Br)` })),
  ]
    .filter(({ text }) => !matchesAnswer(typed, [text]))
    .map(({ label }) => label)
    .join(', ');
