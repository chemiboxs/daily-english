import type { PartOfSpeech, Sense, SenseLevel, Word } from './types/vocabulary';

/** From easy to hard. Lists have only the levels of levels.ts; a single meaning can be C2. */
export const SENSE_LEVELS: readonly SenseLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const PARTS_OF_SPEECH: readonly PartOfSpeech[] = [
  'noun', 'verb', 'adjective', 'adverb', 'pronoun', 'determiner', 'preposition', 'conjunction', 'number', 'interjection',
];

/** "світло; легкий (не важкий; не темний)" has two meanings: a ";" in brackets separates nothing. */
export const splitMeanings = (ukrainian: string): string[] =>
  ukrainian.split(/;(?![^(]*\))/).map(meaning => meaning.trim()).filter(Boolean);

export interface Meaning extends Sense {
  ukrainian: string;
}

/** Every meaning of the prompt with its part of speech and level. Empty if the entry has none yet. */
export const getMeanings = ({ ukrainian, senses = [] }: Pick<Word, 'ukrainian' | 'senses'>): Meaning[] => {
  const parts = splitMeanings(ukrainian);
  return parts.length === senses.length ? senses.map((sense, index) => ({ ...sense, ukrainian: parts[index] })) : [];
};

/** "verb · B1", "B2 · Level estimated" */
export const describeSense = ({ pos, level, estimated }: Sense): string =>
  [pos, level, estimated && 'Level estimated'].filter(Boolean).join(' · ');
