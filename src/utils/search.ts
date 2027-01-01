/**
 * Makes texts comparable: no punctuation, no extra spaces, one kind of apostrophe. Ukrainian words lose theirs,
 * because every keyboard has another one, "ґ" is often typed as "г", and "іти" is "йти".
 */
export const normalize = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'")
    .replace(/([а-яіїєґ])'(?=[а-яіїєґ])/g, '$1')
    .replace(/ґ/g, 'г')
    .replace(/[^\p{L}\p{M}\d']+/gu, ' ')
    .replace(/(^|\s)'+/g, '$1')
    .replace(/'+(?=\s|$)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|\s)іти(?=\s|$)/g, '$1йти');

/** The text stands at the beginning of a word: "ques" in "ask a question". */
export const hasFromWordStart = (text: string, query: string): boolean => ` ${text}`.includes(` ${query}`);
export const hasWholeWords = (text: string, query: string): boolean => ` ${text} `.includes(` ${query} `);

/** The same keys on the English and on the Ukrainian keyboard. */
const ENGLISH_KEYS = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const UKRAINIAN_KEYS = 'йцукенгшщзхїфівапролджєячсмитьбю';

/** What was meant if the other keyboard was on: "руддщ" is "hello", "ghbdsn" is "привіт". */
export const switchKeyboard = (text: string): string => {
  const typed = text.toLowerCase();
  const [from, to] = /[а-яіїєґ]/.test(typed) ? [UKRAINIAN_KEYS, ENGLISH_KEYS] : [ENGLISH_KEYS, UKRAINIAN_KEYS];
  return [...typed].map(letter => to[from.indexOf(letter)] ?? letter).join('');
};

/** How many letters are wrong, missing, too many or in the wrong order. Infinity if there are more than `limit`. */
export const countSlips = (a: string, b: string, limit: number): number => {
  if (Math.abs(a.length - b.length) > limit) return Infinity;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const isSame = a[i - 1] === b[j - 1];
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (isSame ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > limit) return Infinity;
    [before, last] = [last, row];
  }
  return last[b.length] <= limit ? last[b.length] : Infinity;
};

/** How far a text is from what was typed: "recieve" from "receive", "красива" from "красивий". Infinity if it is another word. */
export const getDistance = (typed: string, text: string): number => {
  const [a, b] = [typed, text].map(value => value.replace(/[ ']/g, ''));
  if (a.length < 4 || b.length < 3) return Infinity;
  const slips = countSlips(a, b, a.length < 6 ? 1 : 2);
  if (slips < Infinity || !/[а-яіїєґ]/.test(a)) return slips;
  // Ukrainian words change their endings
  let same = 0;
  while (same < a.length && a[same] === b[same]) same++;
  return same >= 3 && a.length - same <= 3 && b.length - same <= 3 ? 2 + (a.length + b.length - 2 * same) / 10 : Infinity;
};
