import { useEffect, useMemo, useState } from 'react';
import { Dictionary } from '../dictionaries';
import { getBasketItems, getTargets } from '../games';
import { EXERCISES, Exercise, ExerciseOption, MIN_PAIRS, asksOnlyMet, clearListExercise, getNewest } from '../settings';
import { getDictionaryMode } from '../utils/dictionarySchema';
import { playSound } from '../utils/sounds';
import { readJson, readStorage, removeStorage, writeStorage } from '../utils/storage';
import { markHelped } from './difficult';
import { forgetExercise, forgetLearned, recordExercise, setInTask } from './history';
import { setKnown } from './known';
import { loadProgress, pickInTurn, progressKey, saveProgress, unmarkLearned } from './progress';
import { forgetMissed } from './review';
import { clearRound, clearSteps, hasSteps } from './savedRound';
import { Practice } from './usePractice';

/**
 * What was done in the exercises of a list, apart from the learned words: those are only the typed ones.
 * Every exercise goes through the whole list by itself. "copied" is for "Write" with the answer shown: it was typed, but it is not learned.
 */
export type Done = Partial<Record<Exercise | 'copied', string[]>>;

const NO_IDS: string[] = [];

const doneKey = (dictionary: string) => `exercises:${dictionary}`;
/** The word on the screen, so that an exercise goes on where it was left. "Write" has no name in its key. */
export const currentKey = (dictionary: string, exercise?: Exercise) => (exercise ? `current:${exercise}:${dictionary}` : `current:${dictionary}`);
const clearCurrent = (dictionary: string): void => [undefined, ...ONE_BY_ONE].forEach(exercise => removeStorage(currentKey(dictionary, exercise)));

/** These ask one word after another, like "Write". The games choose their words themselves. */
const ONE_BY_ONE = ['build', 'choose'] as const satisfies readonly Exercise[];
const isOneByOne = (exercise: Exercise) => (ONE_BY_ONE as readonly Exercise[]).includes(exercise);

export const loadDone = (dictionary: string): Done => {
  const saved: unknown = readJson(doneKey(dictionary));
  if (!saved || typeof saved !== 'object') return {};
  return Object.fromEntries(Object.entries(saved).filter(([, ids]) => Array.isArray(ids)));
};

export const clearExercises = (dictionary: string): void => {
  removeStorage(doneKey(dictionary));
  clearListExercise(dictionary);
  clearCurrent(dictionary);
};

/** Adds what was done on another device or in an older version. */
export const mergeExercises = (dictionary: string, other: Done): void => {
  const own = loadDone(dictionary);
  for (const [exercise, ids = []] of Object.entries(other) as [keyof Done, string[] | undefined][]) {
    own[exercise] = [...new Set([...(own[exercise] ?? []), ...ids])];
  }
  writeStorage(doneKey(dictionary), JSON.stringify(own));
};

/** What was typed with the answer shown. */
export const getCopiedIds = (dictionary: string): string[] => loadDone(dictionary).copied ?? NO_IDS;

/** One more round with the answer shown. */
export const clearCopied = (dictionary: string): void => {
  const { copied: _copied, ...others } = loadDone(dictionary);
  writeStorage(doneKey(dictionary), JSON.stringify(others));
};

/** Everything that was begun or learned, the last chosen at the end, without what the learner knew before. */
export const getStartedIds = ({ mode, name, ids }: Dictionary): string[] => {
  const { meet = [], ...others } = loadDone(name);
  const { learned, known } = loadProgress(name);
  const open = new Set(ids.filter(id => !known.includes(id)));
  const steps = EXERCISES[mode]?.some(({ value }) => value !== 'steps' && value !== 'baskets') ? NO_IDS : ids.filter(id => hasSteps(mode, id));
  const older = [...learned, ...Object.values(others).flat(), ...steps].filter(id => !meet.includes(id));
  return [...new Set([...older, ...meet])].filter(id => open.has(id));
};

/** What may be asked, the newest last. Without "New" it is the whole list. Known entries are never asked. */
const getMetIds = (dictionary: Dictionary): string[] => {
  if (asksOnlyMet(dictionary.mode)) return getStartedIds(dictionary);
  const { known } = loadProgress(dictionary.name);
  return dictionary.ids.filter(id => !known.includes(id));
};

/** The same array until something changes. */
const useSameIds = (ids: string[]): string[] => {
  const key = JSON.stringify(ids);
  return useMemo(() => JSON.parse(key), [key]);
};

/** What may be asked now. */
export const useMetIds = (dictionary: Dictionary | undefined): string[] => useSameIds(dictionary ? getMetIds(dictionary) : NO_IDS);

/** What "Write" asks. With the answer shown each entry comes once. */
export const useWriteIds = (dictionary: Dictionary | undefined, metIds: string[], isAnswerShown: boolean): string[] => {
  const copied = dictionary && isAnswerShown ? getCopiedIds(dictionary.name) : NO_IDS;
  return useSameIds(metIds.filter(id => !copied.includes(id)));
};

/** The four states of an entry. Together they are the whole list. */
export const countStates = (dictionary: Dictionary) => {
  const { learned: marks, known: knownMarks } = loadProgress(dictionary.name);
  const learned = dictionary.ids.filter(id => marks.includes(id)).length;
  const known = dictionary.ids.filter(id => knownMarks.includes(id)).length;
  const learning = getStartedIds(dictionary).filter(id => !marks.includes(id)).length;
  return { learned, known, learning, fresh: dictionary.ids.length - learned - known - learning };
};

export type EntryState = 'new' | 'learning' | 'learned' | 'known';

/** The state of one entry, see countStates. */
export const getEntryState = (dictionary: Dictionary, id: string): EntryState => {
  const { learned, known } = loadProgress(dictionary.name);
  return learned.includes(id) ? 'learned' : known.includes(id) ? 'known' : getStartedIds(dictionary).includes(id) ? 'learning' : 'new';
};

/** What can be done in an exercise, without the known entries. */
const getOpenTargets = (dictionary: Dictionary, exercise: Exercise): string[] => {
  const { known } = loadProgress(dictionary.name);
  const targets = getTargets(dictionary, exercise);
  if (known.length === 0) return targets;
  // The baskets hold phrases, and a known group has none to sort
  const closed = new Set(
    exercise === 'baskets' && dictionary.mode === 'prepositions'
      ? dictionary.items.filter(({ id }) => known.includes(id)).flatMap(getBasketItems).map(({ id }) => id)
      : known
  );
  return targets.filter(id => !closed.has(id));
};

/** "Write" and the steps of a group are counted by the learned words. */
const getMarks = (dictionary: Dictionary, exercise: Exercise): string[] => {
  if (exercise === 'meet') return getStartedIds(dictionary);
  return (exercise === 'type' || exercise === 'steps' ? loadProgress(dictionary.name).learned : loadDone(dictionary.name)[exercise]) ?? NO_IDS;
};

/** The bar of an exercise. */
export const countDone = (dictionary: Dictionary, exercise: Exercise): { done: number; total: number } => {
  const marks = new Set(getMarks(dictionary, exercise));
  // "New" goes through the whole list, so what is known counts too. The other exercises ask only what was chosen
  if (exercise === 'meet') {
    loadProgress(dictionary.name).known.forEach(id => marks.add(id));
    return { done: dictionary.ids.filter(id => marks.has(id)).length, total: dictionary.ids.length };
  }
  const met = asksOnlyMet(dictionary.mode) ? new Set(getMetIds(dictionary)) : undefined;
  const targets = getOpenTargets(dictionary, exercise).filter(id => !met || met.has(id));
  return { done: targets.filter(id => marks.has(id)).length, total: targets.length };
};

const countShares = (dictionary: Dictionary): number[] => {
  if (dictionary.mode === 'shadowing') {
    const { done, total } = countRounds(dictionary);
    return [done / total];
  }
  const exercises = (EXERCISES[dictionary.mode] ?? []).filter(({ value }) => value !== 'meet').map(({ value }) => value);
  // Word Traps and "Everyday talk" have only their steps
  return (exercises.length > 0 ? exercises : (['steps'] as const)).flatMap(exercise => {
    const targets = getTargets(dictionary, exercise);
    if (targets.length === 0) return [];
    const marks = new Set(getMarks(dictionary, exercise));
    // What is known is never asked, so it counts as done
    const open = new Set(getOpenTargets(dictionary, exercise));
    return targets.filter(id => marks.has(id) || !open.has(id)).length / targets.length;
  });
};

/** The last result for each list, with the saved texts it was made from. */
const shares = new Map<string, { saved: string; result: number[] }>();

/**
 * How much of each exercise of a list is done, from 0 to 1. Unlike the bars it counts the whole list, not only what was chosen. "New" is no exercise.
 * The home screen needs it for all lists at once, so it is counted again only if something was saved, here or in another tab.
 * `countShares` must read nothing but these two records.
 */
export const getShares = (dictionary: Dictionary): number[] => {
  const { name } = dictionary;
  const saved = `${readStorage(progressKey(name))} ${readStorage(doneKey(name))}`;
  const last = shares.get(name);
  if (last?.saved === saved) return last.result;
  const result = countShares(dictionary);
  shares.set(name, { saved, result });
  return result;
};

/** The next exercise that still has something to ask, for the button at the end of a round. */
export const getNextExercise = (dictionary: Dictionary, exercise: Exercise, metIds: string[], isAnswerShown: boolean): ExerciseOption | undefined => {
  if (!asksOnlyMet(dictionary.mode)) return undefined;
  const tabs = EXERCISES[dictionary.mode] ?? [];
  const index = tabs.findIndex(({ value }) => value === exercise);
  const met = new Set(metIds);
  return [...tabs.slice(index + 1), ...tabs.slice(0, index)]
    .filter(({ value }) => value !== 'meet' && (value !== 'pairs' || met.size >= MIN_PAIRS))
    .find(tab => {
      const marks = new Set(getMarks(dictionary, tab.value));
      if (tab.value === 'type' && isAnswerShown) getCopiedIds(dictionary.name).forEach(id => marks.add(id));
      return getOpenTargets(dictionary, tab.value).some(id => met.has(id) && !marks.has(id));
    });
};

/** Is everything done in this exercise that may be asked now? */
export const isDoneWithMet = (dictionary: Dictionary, exercise: Exercise, metIds: string[]): boolean => {
  const marks = new Set(getMarks(dictionary, exercise));
  return getOpenTargets(dictionary, exercise).every(id => marks.has(id) || !metIds.includes(id));
};

/** How many rounds of a text are done, and the first one that is not. */
export const countRounds = (dictionary: Dictionary) => {
  const rounds = (EXERCISES.shadowing ?? []).map(({ value }) => value);
  const left = rounds.filter(round => countDone(dictionary, round).done === 0);
  return { done: rounds.length - left.length, total: rounds.length, next: left[0] ?? rounds[0] };
};

/** "Learn it" in the search, and "Learn it after all": it goes to the chosen ones, so that the exercises ask it. */
export const learnAfterAll = (dictionary: Dictionary, id: string): void => {
  setKnown(dictionary.name, id, false);
  if (!asksOnlyMet(dictionary.mode) || getStartedIds(dictionary).includes(id)) return;
  mergeExercises(dictionary.name, { meet: [id] });
  recordExercise(dictionary.name, 'meet', id);
  startAfresh(dictionary.name);
};

/** "Not learned yet": it was marked by mistake. It goes back to the chosen ones, and its group begins from the start. */
export const learnAgain = (dictionary: Dictionary, id: string): void => {
  saveProgress(dictionary.name, unmarkLearned(loadProgress(dictionary.name), id));
  forgetLearned(`${dictionary.mode}:${id}`);
  forgetMissed([`${dictionary.mode}:${id}`]);
  clearSteps(dictionary.mode, id);
  if (!asksOnlyMet(dictionary.mode)) return;
  mergeExercises(dictionary.name, { meet: [id] });
  startAfresh(dictionary.name);
};

const getPool = (ids: string[], marks: string[] | undefined): string[] => {
  const closed = new Set(marks);
  return ids.filter(id => !closed.has(id));
};

/** The words chosen last come first, then those that are still to learn. */
const choose = (dictionary: string, metIds: string[], pool: string[], currentId: string | null, later: string[]) => {
  const learned = new Set(loadProgress(dictionary).learned);
  const toLearn = pool.filter(id => !learned.has(id));
  const newest = getNewest(getDictionaryMode(dictionary), metIds);
  return pickInTurn(pool, currentId, later, [toLearn.filter(id => newest.includes(id)), newest, toLearn]);
};

/** After new words were chosen, no exercise goes on with the old ones. */
const startAfresh = (dictionary: string): void => {
  (['pairs', 'listen'] as const).forEach(game => clearRound(game, dictionary));
  clearCurrent(dictionary);
};

const start = (name: string, ids: string[], exercise: Exercise, resets: number) => {
  const done = loadDone(name);
  const pool = getPool(ids, done[exercise]);
  const last = readStorage(currentKey(name, exercise));
  const turn = last !== null && pool.includes(last) ? { currentId: last, later: NO_IDS } : choose(name, ids, pool, null, NO_IDS);
  return { name, exercise, resets, done, again: null as string[] | null, ...turn };
};

/** The exercise on the screen. `resets` changes when progress was cleared. */
export const useExerciseProgress = (
  dictionary: Dictionary | undefined,
  exercise: Exercise,
  practice: Practice,
  resets: number,
  metIds: string[]
) => {
  const name = dictionary?.name ?? '';
  const hasOwnWords = isOneByOne(exercise);
  // Not every word has a sentence to build
  const targets = hasOwnWords && dictionary ? getTargets(dictionary, exercise) : undefined;
  const ids = targets ? metIds.filter(id => targets.includes(id)) : metIds;
  const [stored, setState] = useState(() => start(name, ids, exercise, resets));
  let state = stored;
  if (stored.name !== name || stored.exercise !== exercise || stored.resets !== resets) {
    state = start(name, ids, exercise, resets);
    setState(state);
  }
  const pool = getPool(ids, state.again ?? state.done[exercise]);
  // New ones were met
  if (hasOwnWords && pool.length > 0 && (state.currentId === null || !pool.includes(state.currentId))) {
    state = { ...state, ...choose(name, ids, pool, null, state.later) };
    setState(state);
  }
  const { done, again, currentId, later } = state;

  useEffect(() => {
    if (name && hasOwnWords && currentId !== null) writeStorage(currentKey(name, exercise), currentId);
  }, [name, exercise, hasOwnWords, currentId]);

  const save = (change: string[]): Done => {
    const latest = { ...loadDone(name), [exercise]: change };
    writeStorage(doneKey(name), JSON.stringify(latest));
    return latest;
  };
  const add = (id: string) => {
    recordExercise(name, exercise, id);
    return { done: save([...new Set([...(loadDone(name)[exercise] ?? []), id])]), again: again && [...again, id] };
  };
  const moveOn = (latest: Pick<typeof state, 'done' | 'again'>, waiting = later) =>
    setState({ ...state, ...latest, ...choose(name, ids, getPool(ids, latest.again ?? latest.done[exercise]), currentId, waiting) });
  const finishCurrent = () => {
    if (currentId === null) return;
    if (pool.length === 1) playSound('finished');
    moveOn(add(currentId));
  };
  const isLearned = currentId !== null && practice.learnedIds.includes(currentId);

  return {
    /** Ids done in this exercise, or in the round of "Again". A game asks the others first. */
    doneIds: again ?? done[exercise] ?? NO_IDS,
    /** Everything was done once, and the learner goes through it again. */
    isRepeating: again !== null && ids.some(id => !again.includes(id)),
    /** For the games. */
    markDone: (id: string) => {
      if (exercise === 'meet') startAfresh(name);
      setState({ ...state, ...add(id) });
    },
    /** "Again": one more round. What was done stays done. */
    repeat: () => {
      clearRound('listen', name);
      moveOn({ done, again: [] }, NO_IDS);
    },
    /** Back from a card of "New". */
    unmarkDone: (id: string) => {
      startAfresh(name);
      forgetExercise(name, exercise, id);
      setState({ ...state, done: save((loadDone(name)[exercise] ?? []).filter(other => other !== id)) });
    },
    /** Letters stand on one screen, so all of them are met at once. */
    markMet: (met: string[]) => {
      mergeExercises(name, { meet: met });
      setState({ ...state, done: loadDone(name) });
    },
    /** The words of an exercise that asks one after another. Undefined for "Write", which has the learned words. */
    words: hasOwnWords
      ? {
          currentId,
          done: ids.length - pool.length,
          total: ids.length,
          isCompleted: pool.length === 0,
          canPutOff: pool.length > 1,
          learnCurrent: () => {
            if (currentId !== null) practice.learn(currentId);
            finishCurrent();
          },
          /** Nothing was typed: the exercise is done, but the word is not learned. */
          copyCurrent: finishCurrent,
          /** Tapped wrong: it comes up again, and nothing is marked. */
          missCurrent: () => moveOn({ done, again }),
          postponeCurrent: (isShown = true) => {
            if (dictionary && currentId !== null) markHelped(dictionary.mode, currentId, isShown);
            moveOn({ done, again });
          },
          /** "Later": it comes after all the others. */
          putOffCurrent: () => {
            if (!dictionary || currentId === null) return;
            setInTask(`${dictionary.mode}:${currentId}`, false);
            playSound('skipped');
            moveOn({ done, again }, [...later.filter(id => id !== currentId), currentId]);
          },
          /** Not for a learned word: it is known already. */
          knowCurrent: isLearned
            ? undefined
            : () => {
                if (currentId !== null) practice.know(currentId);
              },
        }
      : undefined,
  };
};

export type ExerciseProgress = ReturnType<typeof useExerciseProgress>;
export type ExerciseWords = NonNullable<ExerciseProgress['words']>;
