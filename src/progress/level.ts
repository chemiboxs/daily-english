import { Dictionary, dictionaries } from '../dictionaries';
import { GRAMMAR_LEVELS, getExercises, getTopics } from '../grammar';
import { LevelChoice, STUDY_LEVELS, StudyLevel } from '../levels';
import { SECTIONS, getSectionLists } from '../sections';
import { readStorage, writeStorage } from '../utils/storage';
import { getShares, getStartedIds } from './exercises';
import { isLevelDone, loadGrammar } from './grammar';
import { loadLastList } from './lastList';
import { loadProgress } from './progress';

const KEY = 'studyLevel';

export const saveLevel = (level: LevelChoice): void => writeStorage(KEY, level);

/** From a progress file, if none was chosen on this device. */
export const restoreLevel = (level: unknown): void => {
  const saved = (['All', ...STUDY_LEVELS] as const).find(value => value === level);
  if (saved && readStorage(KEY) === null) saveLevel(saved);
};

const isBegun = (list: Dictionary): boolean => getStartedIds(list).length > 0 || loadProgress(list.name).known.length > 0;

/** The chosen level. Who began before there were levels gets the one of the last list. Undefined for a new learner, who is asked. */
export const loadLevel = (): LevelChoice | undefined => {
  const saved = readStorage(KEY);
  if (saved === 'All') return saved;
  const chosen = STUDY_LEVELS.find(level => level === saved);
  if (chosen) return chosen;
  const last = loadLastList();
  const begun =
    dictionaries.find(({ name }) => name === last)?.level ??
    [...STUDY_LEVELS].reverse().find(level => dictionaries.some(list => list.level === level && isBegun(list))) ??
    (Object.keys(loadGrammar()).length > 0 ? 'A1' : undefined);
  if (begun) saveLevel(begun);
  return begun;
};

export interface Part {
  title: string;
  finished: number;
  /** The finished exercises, and in part those that were begun. Only for the percentage. */
  done: number;
  total: number;
}

const toPart = (title: string, shares: number[]): Part => ({
  title,
  finished: shares.filter(share => share === 1).length,
  done: shares.reduce((sum, share) => sum + share, 0),
  total: shares.length,
});

/** How far the learner is in each section of a level. Typing is only an extra. */
export const countParts = (level: StudyLevel): Part[] => {
  const progress = loadGrammar();
  const grammar = getTopics(level).flatMap(topic =>
    getExercises(topic).map(({ value }) => GRAMMAR_LEVELS.filter((_, i) => isLevelDone(topic.id, value, i, progress)).length / GRAMMAR_LEVELS.length)
  );
  return SECTIONS.flatMap(({ id, title }) => [
    ...(id === 'verbs' ? [toPart('Grammar', grammar)] : []),
    toPart(title, getSectionLists(id).filter(list => list.level === level).flatMap(getShares)),
  ]).filter(({ total }) => total > 0);
};

export const sumParts = (parts: Part[]): Omit<Part, 'title'> => ({
  finished: parts.reduce((sum, { finished }) => sum + finished, 0),
  done: parts.reduce((sum, { done }) => sum + done, 0),
  total: parts.reduce((sum, { total }) => sum + total, 0),
});

/** "50%". It is 100% only when everything is done. */
export const toPercent = ({ done, total }: Omit<Part, 'title'>): string => {
  // Thirds do not add up exactly
  const percent = Math.floor((100 * done) / Math.max(1, total) + 1e-6);
  return percent === 0 && done > 0 ? '<1%' : `${percent}%`;
};
