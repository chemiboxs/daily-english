/**
 * Makes texts comparable: no punctuation, no extra spaces, one kind of apostrophe. Ukrainian words lose theirs,
 * because every keyboard has another one, and "ґ" is often typed as "г".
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
    .trim();

/** The text stands at the beginning of a word: "ques" in "ask a question". */
export const hasFromWordStart = (text: string, query: string): boolean => ` ${text}`.includes(` ${query}`);
export const hasWholeWords = (text: string, query: string): boolean => ` ${text} `.includes(` ${query} `);
