import { Level, LEVELS } from '../shadowing';
import { Misses, getTrickyKeys, sumMisses } from '../trickyKeys';
import { NEW_RUN, Run } from '../typing';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';

const KEY = 'typing';
/** The texts that were left before the end. */
const RUNS_KEY = 'typingRuns';
/** The wrong letters of the last texts. */
const MISSES_KEY = 'typingMisses';
const KEPT_TEXTS = 5;
/** In per cent. Pressing keys at random is fast too, so a best result needs this. */
export const MIN_ACCURACY = 90;

/** The best time a text was typed to the end. One with a low accuracy only shows that it was done. */
export interface TypingResult {
  /** Characters per minute. */
  speed: number;
  /** In per cent. */
  accuracy: number;
}

/** By the id of the text and its version: "3 easy". */
export type TypingResults = Record<string, TypingResult>;

const toKey = (id: string, level: Level): string => `${id} ${level}`;

export const parseTyping = (value: unknown): TypingResults => {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, Partial<TypingResult> | null>).flatMap(([key, result]) =>
      Number.isFinite(result?.speed) && Number.isFinite(result?.accuracy)
        ? [[key, { speed: result!.speed!, accuracy: result!.accuracy! }]]
        : []
    )
  );
};

export const loadTyping = (): TypingResults => {
  try {
    return parseTyping(JSON.parse(readStorage(KEY) ?? 'null'));
  } catch {
    return {};
  }
};

const isAccurate = ({ accuracy }: TypingResult): boolean => accuracy >= MIN_ACCURACY;

const isBetter = (result: TypingResult, old: TypingResult): boolean =>
  isAccurate(result) === isAccurate(old) ? result.speed > old.speed : isAccurate(result);

/** Keeps the better result of each text. */
export const mergeTyping = (results: TypingResults): void => {
  const merged = loadTyping();
  for (const [key, result] of Object.entries(results)) {
    if (!merged[key] || isBetter(result, merged[key])) merged[key] = result;
  }
  writeStorage(KEY, JSON.stringify(merged));
};

export const clearTyping = (): void => {
  removeStorage(KEY);
  removeStorage(RUNS_KEY);
  removeStorage(MISSES_KEY);
};

/** Undefined too if the text was typed only with a low accuracy. */
export const getBest = (id: string, level: Level): TypingResult | undefined => {
  const result = loadTyping()[toKey(id, level)];
  return result && isAccurate(result) ? result : undefined;
};

export const saveResult = (id: string, level: Level, result: TypingResult): void => mergeTyping({ [toKey(id, level)]: result });

/** The fastest result in either version, if it is accurate. */
export const getBestSpeed = (id: string, results: TypingResults): number | undefined => {
  const speeds = LEVELS.flatMap(({ value }) => {
    const result = results[toKey(id, value)];
    return result && isAccurate(result) ? result.speed : [];
  });
  return speeds.length > 0 ? Math.max(...speeds) : undefined;
};

/** Typed to the end in either version. */
export const isTyped = (id: string, results: TypingResults): boolean => LEVELS.some(({ value }) => results[toKey(id, value)] !== undefined);

/** How many of these texts were typed to the end, in either version. */
export const countTyped = (ids: string[], results = loadTyping()): number =>
  ids.filter(id => isTyped(id, results)).length;

const LEVEL_KEY = 'typingLevel';

/** The version chosen last. */
export const loadTypingLevel = (): Level => LEVELS.find(({ value }) => value === readStorage(LEVEL_KEY))?.value ?? 'easy';

export const saveTypingLevel = (level: Level): void => writeStorage(LEVEL_KEY, level);

/** The beginning of a text, up to the last whole sentence. */
type SavedRun = Pick<Run, 'piece' | 'typed' | 'mistakes' | 'missed' | 'time'>;

const parseMisses = (value: unknown): Misses =>
  value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([letter, count]) => /^[a-z]$/.test(letter) && Number.isFinite(count))) : {};

const loadMisses = (): Misses[] => {
  try {
    const saved = JSON.parse(readStorage(MISSES_KEY) ?? 'null');
    return Array.isArray(saved) ? saved.map(parseMisses) : [];
  } catch {
    return [];
  }
};

/** After a text was typed to the end. */
export const saveMisses = (misses: Misses): void => writeStorage(MISSES_KEY, JSON.stringify([...loadMisses(), misses].slice(-KEPT_TEXTS)));

/** The tricky keys of the last texts. */
export const loadTrickyKeys = (): string[] => getTrickyKeys(sumMisses(loadMisses()));

const loadRuns = (): Record<string, Partial<SavedRun> | null> => {
  try {
    const saved = JSON.parse(readStorage(RUNS_KEY) ?? 'null');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
};

/** Where the learner stopped. A new run if the text was not begun, or its beginning has changed since. */
export const loadRun = (id: string, level: Level, pieces: string[]): Run => {
  const { piece = 0, typed, mistakes, missed, time } = loadRuns()[toKey(id, level)] ?? {};
  const isValid =
    Number.isInteger(piece) && piece > 0 && piece < pieces.length &&
    typed === pieces.slice(0, piece).join('').length &&
    Number.isFinite(mistakes) && Number.isFinite(time);
  return isValid ? { ...NEW_RUN, piece, typed: typed!, mistakes: mistakes!, missed: parseMisses(missed), time: time! } : NEW_RUN;
};

export const saveRun = (id: string, level: Level, { piece, typed, mistakes, missed, time }: Run): void =>
  writeStorage(RUNS_KEY, JSON.stringify({ ...loadRuns(), [toKey(id, level)]: { piece, typed, mistakes, missed, time } }));

export const clearRun = (id: string, level: Level): void => {
  const { [toKey(id, level)]: _cleared, ...others } = loadRuns();
  writeStorage(RUNS_KEY, JSON.stringify(others));
};
