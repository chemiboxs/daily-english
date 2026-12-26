import { shuffle } from './shuffle';

const MIN_WORDS = 4;
const MAX_WORDS = 9;

/** Words that can stand in several places ("We just moved here"), and pairs that can change places ("cats and dogs"). */
const MOVABLE =
  /\b(and|or|also|just|only|even|still|already|always|usually|often|sometimes|never|really|probably|maybe|please|now|then|today|tonight|tomorrow|yesterday|again|together|too|almost|finally|quickly|slowly|quietly|carefully|suddenly|both)\b/i;

/**
 * True if the words of a sentence have one clear order. The capital letter and the full stop show the first and the last
 * word, so only the words between them can have a second right place.
 */
export const hasClearOrder = (sentence: string): boolean => {
  const words = sentence.split(' ');
  if (words.length < MIN_WORDS || words.length > MAX_WORDS) return false;
  // One plain sentence: no conversation, no second sentence, nothing between commas
  if (/["“”]|[.?!,;:—–]\s/.test(sentence)) return false;
  return !MOVABLE.test(words.slice(1, -1).join(' '));
};

/** The words in a wrong order. Never the right one by chance. */
export const scramble = (sentence: string): string[] => {
  const words = sentence.split(' ');
  const mixed = shuffle(words);
  return mixed.join(' ') === sentence ? [...words.slice(1), words[0]] : mixed;
};
