import type { ParsedDictionary } from './dictionarySchema';

/** The judgment about one new entry, in scripts/content/reviewed.json. */
interface Review {
  /** Practical Value from 1 to 10: an opinion, not a statistic. */
  value: number;
  /** "unverified", or the source of the frequency data. */
  popularity: string;
  /** Entries that are close to it, and why both stay. */
  near?: Record<string, string>;
}

export interface Reviews {
  /** Written the same, but different: "make up" and "makeup". */
  allowed: Record<string, string>;
  entries: Record<string, Review>;
}

interface Entry {
  id: number;
  file: string;
  english: string;
  /** Other spellings and answers. */
  others: string[];
  ukrainian: string;
  /** Word Traps and irregular verbs practice words of other lists on purpose. */
  isPractice: boolean;
}

/** Every entry from this id on needs a review. The older ones were added before the rule. */
const FIRST_REVIEWED = 6001;
const MIN_VALUE = 7;

/** "Carry-on" and "carry on" are written the same. */
const toKey = (text: string): string => text.toLowerCase().replace(/[^a-z]/g, '');

/** "відповідальність; обов'язок (на роботі)" has two meanings. */
const getMeanings = (ukrainian: string): string[] =>
  ukrainian
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .split(/[;,]/)
    .map(meaning => meaning.trim())
    .filter(Boolean);

const getEntries = (file: string, { mode, items }: ParsedDictionary): Entry[] => {
  if (mode === 'words' || mode === 'phrases') {
    return items.map(({ id, english, ukrainian, alternatives = [], british = [] }) => ({ id: Number(id), file, english, ukrainian, others: [...alternatives, ...british], isPractice: false }));
  }
  if (mode === 'talk') {
    return items.flatMap(({ id, items: talks }) => talks.map(({ english, ukrainian }) => ({ id: Number(id), file, english, ukrainian, others: [], isPractice: false })));
  }
  if (mode === 'irregular') return items.map(({ id, base, ukrainian }) => ({ id: Number(id), file, english: base, ukrainian, others: [], isPractice: true }));
  if (mode === 'mixups') {
    return items.flatMap(({ id, words }) => words.map(({ english, ukrainian }) => ({ id: Number(id), file, english, ukrainian, others: [], isPractice: true })));
  }
  return [];
};

/** Repeats in all lists together, and new entries that nobody has judged. The build stops if there is anything. */
export const findContentProblems = (lists: { file: string; parsed: ParsedDictionary }[], { allowed, entries: reviews }: Reviews): string[] => {
  const entries = lists.flatMap(({ file, parsed }) => getEntries(file, parsed));
  const problems: string[] = [];
  const names = new Set(entries.map(({ english }) => english));

  entries.forEach((entry, index) => {
    const { english, file } = entry;
    const isNew = entry.id >= FIRST_REVIEWED;
    const review = reviews[english];
    const place = `${file}: "${english}"`;
    if (isNew && !entry.isPractice) {
      if (!review) problems.push(`${place} has no review in scripts/content/reviewed.json`);
      else if (!Number.isInteger(review.value) || review.value > 10) problems.push(`${place} needs a value from 1 to 10`);
      else if (review.value < MIN_VALUE) problems.push(`${place} has a practical value of ${review.value}, but ${MIN_VALUE} is needed`);
      if (review && !review.popularity) problems.push(`${place} needs its popularity: "unverified" or a source`);
      for (const name of Object.keys(review?.near ?? {})) if (!names.has(name)) problems.push(`${place} is close to "${name}", but no list has it`);
    }
    if (entry.isPractice) return;

    const keys = [english, ...entry.others].map(toKey);
    entries.forEach((other, otherIndex) => {
      if (index === otherIndex) return;
      const isNamed = !!review?.near?.[other.english] || !!reviews[other.english]?.near?.[english];
      const isSame = toKey(english) === toKey(other.english);
      const where = `${place} and "${other.english}" (${other.file})`;
      if (isSame && !(toKey(english) in allowed)) {
        // Older words are practiced again in Word Traps on purpose. A new one must not repeat them
        if ((isNew || index < otherIndex) && (isNew || !other.isPractice)) problems.push(`${where} are written the same`);
      } else if (isNew && !isSame && !isNamed) {
        if (keys.some(key => [other.english, ...other.others].map(toKey).includes(key))) problems.push(`${where} accept the same answer`);
        else if (getMeanings(entry.ukrainian).some(meaning => getMeanings(other.ukrainian).includes(meaning))) problems.push(`${where} have the same meaning in Ukrainian. Leave one out, or say in "near" why both stay`);
      }
    });
  });
  for (const name of Object.keys(reviews)) if (!names.has(name)) problems.push(`scripts/content/reviewed.json: no list has "${name}"`);
  return [...new Set(problems)];
};
