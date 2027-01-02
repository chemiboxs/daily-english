import type { Sense } from '../types/vocabulary';
import type { ParsedDictionary } from './dictionarySchema';

/** The judgment about one new entry, in scripts/content/reviewed.json. */
interface Review {
  /** For building sentences, from 1 to 10: an opinion. It puts candidates in order and keeps nothing out. */
  usefulness: number;
  /** Who checked that the wording is natural: "native speaker", "Longman". */
  natural?: string;
  /** The published source of an Everyday talk expression. Words and phrases have theirs from levels.mjs. */
  source?: string;
  /** Entries that are close to it, and why both stay. */
  near?: Record<string, string>;
}

export interface Reviews {
  /** Written the same, but different: "make up" and "makeup". */
  allowed: Record<string, string>;
  entries: Record<string, Review>;
}

/** Where the levels come from: scripts/content/sources/levels.json, written by scripts/content/levels.mjs and not in Git. */
export interface Evidence {
  /** By "words:269" or "phrases:611". */
  entries: Record<string, { english: string; senses: { sources: Record<string, string[]>; estimate?: { hardest: string; level: string } }[] } | undefined>;
}

interface Entry {
  id: number;
  file: string;
  english: string;
  /** Other spellings and answers. */
  others: string[];
  ukrainian: string;
  /** Only words and phrases have levels for each meaning. */
  kind?: 'words' | 'phrases';
  senses?: Sense[];
  /** Word Traps and irregular verbs practice words of other lists on purpose. */
  isPractice: boolean;
}

/** Every entry from this id on needs a review. The older ones were added before the rule. */
const FIRST_REVIEWED = 6001;
/** From this id on every requirement must be met. Older entries have been checked only for their levels and repeats. */
const FIRST_COMPLETE = 8033;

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
    return items.map(({ id, english, ukrainian, alternatives = [], british = [], senses }) => ({ id: Number(id), file, english, ukrainian, kind: mode, senses, others: [...alternatives, ...british], isPractice: false }));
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

/** The level of every meaning needs a published source, or it is marked as estimated. */
const findLevelProblems = ({ id, english, kind, senses }: Entry, place: string, evidence?: Evidence): string[] => {
  if (!kind) return [];
  if (!senses) return [`${place} needs "senses" with a level for each meaning`];
  if (!evidence) return [];
  const found = evidence.entries[`${kind}:${id}`];
  if (found?.english !== english || found.senses.length !== senses.length) return [`${place} has not been looked up: run "npm run levels -- --update"`];
  return senses.flatMap(({ pos, level, estimated }, index) => {
    const { sources, estimate } = found.senses[index];
    const published = Object.values(sources).flat();
    if (kind === 'words' && !pos) return [`${place} needs a part of speech`];
    if (!estimated) return published.includes(level) ? [] : [`${place} is ${level}, but no source says so`];
    if (published.length > 0) return [`${place} is marked as estimated, but has a published level: ${published.join(', ')}`];
    if (id >= FIRST_COMPLETE && (kind === 'words' || !estimate)) return [`${place} needs a published level. Only phrases may have an estimated one`];
    return [];
  });
};

/** Repeats in all lists together, and new entries that do not meet the requirements. The build stops if there is anything. */
export const findContentProblems = (lists: { file: string; parsed: ParsedDictionary }[], { allowed, entries: reviews }: Reviews, evidence?: Evidence): string[] => {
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
      else if (!Number.isInteger(review.usefulness) || review.usefulness < 1 || review.usefulness > 10) problems.push(`${place} needs a usefulness from 1 to 10`);
      if (review && entry.id >= FIRST_COMPLETE && !review.natural) problems.push(`${place} needs "natural" in its review: who checked that the wording is natural`);
      if (review && entry.id >= FIRST_COMPLETE && !entry.kind && !review.source) problems.push(`${place} needs the "source" of its level in its review`);
      for (const name of Object.keys(review?.near ?? {})) if (!names.has(name)) problems.push(`${place} is close to "${name}", but no list has it`);
    }
    problems.push(...findLevelProblems(entry, place, evidence));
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
