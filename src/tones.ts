import type { Tone, Word } from './types/vocabulary';

/** From official to relaxed. Topics are something else: a tone says with whom an expression fits. */
export const TONES: readonly { value: Tone; label: string }[] = [
  { value: 'formal', label: 'Formal' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'conversational', label: 'Conversational' },
];

export const getToneLabel = (tone: Tone): string => TONES.find(({ value }) => value === tone)?.label ?? tone;

/** The tones in a list. Only Natural English has them. */
export const getTones = (items: readonly Pick<Word, 'tone'>[]): Tone[] =>
  TONES.map(({ value }) => value).filter(value => items.some(({ tone }) => tone === value));
