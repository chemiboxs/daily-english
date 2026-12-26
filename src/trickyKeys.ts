import { TYPING_TEXTS } from './typing';
import { shuffle } from './utils/shuffle';

/** How many times each letter was not right at once: { b: 6 }. */
export type Misses = Record<string, number>;

/** One wrong key may be an accident. */
const MIN_MISSES = 2;
const MAX_KEYS = 3;

/** Words of the texts without names, which have a capital letter, and without parts of "didn't" or "gray-haired". */
const WORDS = [
  ...new Set(
    TYPING_TEXTS.flatMap(({ text }) => [...text.easy, ...text.original])
      .flatMap(piece => piece.match(/[\p{L}'’-]+/gu) ?? [])
      .filter(word => /^[a-z]{2,8}$/.test(word))
  ),
];

/** Fewer words with a letter are no practice. The texts have hardly any with Z. */
const MIN_WORDS = 3;
const hasWords = (letter: string): boolean => WORDS.filter(word => word.includes(letter)).length >= MIN_WORDS;

/** The letters with the most mistakes, the worst first. */
export const getTrickyKeys = (misses: Misses): string[] =>
  Object.entries(misses)
    .filter(([letter, count]) => count >= MIN_MISSES && hasWords(letter))
    .sort(([, a], [, b]) => b - a)
    .slice(0, MAX_KEYS)
    .map(([letter]) => letter);

export const sumMisses = (all: Misses[]): Misses => {
  const sum: Misses = {};
  for (const [letter, count] of all.flatMap(misses => Object.entries(misses))) sum[letter] = (sum[letter] ?? 0) + count;
  return sum;
};

/** Seconds of one practice. */
export const PRACTICE_TIME = 60;
/** More than anybody types in this time. */
const LINES = 40;
const LINE_LENGTH = 48;
/** Enough for variety, few enough to be full of the letter. */
const POOL = 40;

/** Lines of words to type. The letters take turns, so that a rare one comes as often as the others. */
export const makeLines = (letters: string[]): string[] => {
  const countIn = (word: string, letter: string) => word.split(letter).length - 1;
  const pools = letters.map(letter =>
    WORDS
      .filter(word => word.includes(letter))
      .sort((a, b) => countIn(b, letter) / b.length - countIn(a, letter) / a.length)
      .slice(0, POOL)
  );
  const queues = pools.map(() => [] as string[]);
  let turn = 0;
  const takeWord = (line: string[]): string => {
    const i = turn++ % pools.length;
    if (queues[i].length === 0) queues[i] = shuffle(pools[i]);
    const fresh = queues[i].findIndex(word => !line.includes(word));
    return queues[i].splice(Math.max(fresh, 0), 1)[0];
  };
  return Array.from({ length: LINES }, () => {
    const line: string[] = [];
    while (line.join(' ').length < LINE_LENGTH - 8) line.push(takeWord(line));
    return line.join(' ');
  });
};
