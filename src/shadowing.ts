import type { RecordedVoice } from './utils/recordings';
import { getRecordingName } from './utils/recordingName';
import { splitWords } from './utils/lookup';

/** The versions of a text. The first one is the default. */
export const LEVELS = [
  { value: 'easy', label: 'Easier (A2–B1)' },
  { value: 'original', label: 'Original' },
] as const;
export type Level = (typeof LEVELS)[number]['value'];

/** Milliseconds at which each word of a piece begins, and the length of the piece. */
export interface WordTimes {
  starts: number[];
  length: number;
}

/** About as fast as the recordings, for a piece without saved times. */
const MS_PER_LETTER = 78;

/** Without saved times a long word gets more time than a short one, and a comma a pause. */
const estimate = (text: string): WordTimes => {
  const starts: number[] = [];
  let time = 50;
  for (const { text: piece, isWord } of splitWords(text)) {
    if (isWord) starts.push(time);
    time += isWord ? (piece.length + 1) * MS_PER_LETTER : /[,;:.!?—]/.test(piece) ? 200 : 0;
  }
  return { starts, length: time };
};

type SavedTimes = Record<string, Record<string, number[]>>;
let saved: Promise<SavedTimes[]> | undefined;
const files = import.meta.glob<SavedTimes>(['./wordTimes.json', './withheld/wordTimes.json'], { import: 'default' });
const loadSaved = () => Promise.all(Object.values(files).map(load => load()));

/** The recording tool saves them in src/wordTimes.json: the start of each word, and the length at the end. */
export const loadWordTimes = async (text: string, { folder }: RecordedVoice): Promise<WordTimes> => {
  saved ??= loadSaved();
  const name = getRecordingName(text);
  const numbers = (await saved).map(times => times[folder]?.[name]).find(Boolean);
  const words = splitWords(text).filter(({ isWord }) => isWord).length;
  return numbers?.length === words + 1 ? { starts: numbers.slice(0, -1), length: numbers[words] } : estimate(text);
};

/** For a recording that is a little longer or shorter than the times say. */
export const stretch = ({ starts, length }: WordTimes, newLength: number): WordTimes => ({
  starts: starts.map(start => (start * newLength) / length),
  length: newLength,
});

/** Where the text is from. Our own texts have no source, so that nobody takes the people and numbers in them for real. */
export const getSourceLine = ({ source }: { source?: string }, isEasy: boolean): string =>
  source ? `${isEasy ? 'Adapted from' : 'From'} ${source}` : 'Written for Daily Lingo';
