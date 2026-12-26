import { GRAMMAR, GRAMMAR_EXERCISES, GRAMMAR_LEVELS, GrammarExercise, getExercises, getLevelCount } from '../grammar';
import { Topic } from '../types/grammar';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';

/** Its name from the time when tenses were the only topics. */
const KEY = 'tenses';
const TABS_KEY = 'grammarTabs';

export type GrammarTab = 'explanation' | GrammarExercise;

/** The finished levels of each topic: { "past-simple": ["sort 0", "sort 1"] }. */
export type GrammarProgress = Record<string, string[]>;

const toKey = (exercise: GrammarExercise, level: number): string => `${exercise} ${level}`;
const ALL_LEVELS = GRAMMAR_EXERCISES.flatMap(({ value }) => GRAMMAR_LEVELS.map((_, level) => ({ exercise: value, level })));
const KEYS = ALL_LEVELS.map(({ exercise, level }) => toKey(exercise, level));

export const parseGrammar = (value: unknown): GrammarProgress => {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([id, levels]) => {
      const known = Array.isArray(levels) ? KEYS.filter(key => levels.includes(key)) : [];
      return known.length > 0 ? [[id, known]] : [];
    })
  );
};

const read = (key: string): unknown => {
  try {
    return JSON.parse(readStorage(key) ?? 'null');
  } catch {
    return null;
  }
};

export const loadGrammar = (): GrammarProgress => parseGrammar(read(KEY));

/** Adds levels to the finished ones. Nothing is lost. */
export const mergeGrammar = (added: GrammarProgress): void => {
  const saved = loadGrammar();
  for (const [id, levels] of Object.entries(added)) saved[id] = [...new Set([...(saved[id] ?? []), ...levels])];
  writeStorage(KEY, JSON.stringify(saved));
};

export const markLevel = (id: string, exercise: GrammarExercise, level: number): void => mergeGrammar({ [id]: [toKey(exercise, level)] });

export const isLevelDone = (id: string, exercise: GrammarExercise, level: number, progress = loadGrammar()): boolean =>
  progress[id]?.includes(toKey(exercise, level)) ?? false;

export const countLevels = (id: string, progress = loadGrammar()): number => progress[id]?.length ?? 0;

/** Topics with all their levels finished. */
export const countTopics = (progress = loadGrammar(), topics = GRAMMAR): number => topics.filter(topic => countLevels(topic.id, progress) === getLevelCount(topic)).length;

/** The next level that is not finished: first the ones after this one. */
export const getNextLevel = (topic: Topic, exercise: GrammarExercise, level: number): { exercise: GrammarExercise; level: number } | undefined => {
  const exercises = getExercises(topic).map(({ value }) => value);
  const levels = ALL_LEVELS.filter(next => exercises.includes(next.exercise));
  const index = levels.findIndex(next => next.exercise === exercise && next.level === level);
  const progress = loadGrammar();
  return [...levels.slice(index + 1), ...levels.slice(0, index)].find(next => !isLevelDone(topic.id, next.exercise, next.level, progress));
};

/** The tab used last in this topic. A new topic begins with the explanation. */
export const loadGrammarTab = (topic: Topic): GrammarTab => {
  const tab = (read(TABS_KEY) as Record<string, unknown> | null)?.[topic.id];
  return getExercises(topic).find(({ value }) => value === tab)?.value ?? 'explanation';
};
export const saveGrammarTab = (id: string, tab: GrammarTab): void => writeStorage(TABS_KEY, JSON.stringify({ ...(read(TABS_KEY) as object | null), [id]: tab }));

export const grammarRoundKey = (id: string, exercise: GrammarExercise, level: number): string => `round:topic:${id}:${toKey(exercise, level)}`;

/** For "Reset progress". */
export const clearGrammar = (): void => {
  removeStorage(KEY);
  removeStorage(TABS_KEY);
  for (const { id } of GRAMMAR) ALL_LEVELS.forEach(({ exercise, level }) => removeStorage(grammarRoundKey(id, exercise, level)));
};
