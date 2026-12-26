import { GRAMMAR } from '../grammar';
import { Topic } from '../types/grammar';
import { shuffle } from '../utils/shuffle';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { GrammarProgress, isLevelDone, loadGrammar } from './grammar';

/** Mixed practice asks from these exercises: one sentence, and the learner chooses the rule. */
const EXERCISES = ['choose', 'fix'] as const;
const LEVELS = [0, 1, 2];
const SIZE = 10;
/** With one topic there is nothing to mix. */
const MIN_TOPICS = 2;

export const MIXED_KEY = 'round:grammar-mixed';
const MISSED_KEY = 'grammarMissed';

export interface MixedTask {
  topicId: string;
  exercise: (typeof EXERCISES)[number];
  level: number;
  index: number;
}

/** The topics that take part: those with a finished level of Choose. */
export const getMixedTopics = (progress: GrammarProgress = loadGrammar()): Topic[] =>
  GRAMMAR.filter(({ id }) => LEVELS.some(level => isLevelDone(id, 'choose', level, progress)));
export const canMixGrammar = (topics = getMixedTopics()): boolean => topics.length >= MIN_TOPICS;
/** How many topics are still needed. */
export const countMissingTopics = (topics = getMixedTopics()): number => Math.max(0, MIN_TOPICS - topics.length);

/** Rules missed in mixed practice and not answered since: { "future": ["sign"] }. */
const loadMissed = (): Record<string, string[]> => {
  try {
    const value: unknown = JSON.parse(readStorage(MISSED_KEY) ?? 'null');
    if (!value || typeof value !== 'object') return {};
    return Object.fromEntries(Object.entries(value).filter(([, rules]) => Array.isArray(rules)));
  } catch {
    return {};
  }
};

export const markMissedRule = (id: string, rule: string, isMissed: boolean): void => {
  const missed = loadMissed();
  const others = (missed[id] ?? []).filter(item => item !== rule);
  writeStorage(MISSED_KEY, JSON.stringify({ ...missed, [id]: isMissed ? [...others, rule] : others }));
};

export const getMixedTask = ({ topicId, exercise, level, index }: MixedTask) => {
  const topic = GRAMMAR.find(({ id }) => id === topicId)!;
  return exercise === 'choose'
    ? { topic, exercise, task: topic.choose[level][index] }
    : { topic, exercise, task: topic.fix![level][index] };
};

const isSame = (a: MixedTask, b: MixedTask): boolean =>
  a.topicId === b.topicId && a.exercise === b.exercise && a.level === b.level && a.index === b.index;

/** Takes one task from each topic in turn. Missed rules come first, the tasks of the last round come last. */
export const createMixedTasks = (last: MixedTask[] = []): MixedTask[] => {
  const progress = loadGrammar();
  const missed = loadMissed();
  const getRank = (task: MixedTask): number =>
    (missed[task.topicId]?.includes(getMixedTask(task).task.rule) ? 0 : 2) + (last.some(other => isSame(task, other)) ? 1 : 0);
  const lists = shuffle(getMixedTopics(progress))
    .map(topic =>
      shuffle(
        EXERCISES.flatMap(exercise =>
          LEVELS.filter(level => isLevelDone(topic.id, exercise, level, progress)).flatMap(level =>
            (topic[exercise]?.[level] ?? []).map((_, index): MixedTask => ({ topicId: topic.id, exercise, level, index }))
          )
        )
      ).sort((a, b) => getRank(a) - getRank(b))
    )
    // With more topics than questions, those with a missed rule are not left out
    .sort((a, b) => getRank(a[0]) - getRank(b[0]));
  const turns = Math.max(0, ...lists.map(list => list.length));
  const tasks = Array.from({ length: turns }, (_, turn) => lists.flatMap(list => list[turn] ?? [])).flat();
  return shuffle(tasks.slice(0, SIZE));
};

/** A finished round is not shown again when mixed practice is opened from the list. */
export const dropFinishedMixed = (): void => {
  try {
    if (JSON.parse(readStorage(MIXED_KEY) ?? 'null')?.state?.isFinished) removeStorage(MIXED_KEY);
  } catch {
    removeStorage(MIXED_KEY);
  }
};

/** For "Reset progress". */
export const clearMixedGrammar = (): void => {
  removeStorage(MIXED_KEY);
  removeStorage(MISSED_KEY);
};
