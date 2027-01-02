import { useEffect, useState } from 'react';
import { getNewest } from '../settings';
import { getDictionaryMode } from '../utils/dictionarySchema';
import { playSound } from '../utils/sounds';
import { onStorageChange, readStorage, writeStorage } from '../utils/storage';
import { markHelped, markKnown, removeDifficult } from './difficult';
import { clearExercises, currentKey, mergeExercises } from './exercises';
import { recordAnswered, recordLearned, setInTask } from './history';
import { setKnown } from './known';
import { EMPTY, Progress, getPool, loadProgress, markLearned, pickInTurn, progressKey, saveProgress } from './progress';
import { forgetMissed } from './review';
import { clearRounds } from './savedRound';

interface PracticeState {
  dictionary: string;
  progress: Progress;
  currentId: string | null;
  /** Put off with "Later". They wait until the others were asked. */
  later: string[];
  /** How many entries could be asked. When it grows, new ones were chosen. */
  met: number;
}

const pick = (dictionary: string, metIds: string[], pool: string[], currentId: string | null, later: string[]) =>
  pickInTurn(pool, currentId, later, [getNewest(getDictionaryMode(dictionary), metIds)]);

const start = (dictionary: string, ids: string[]): PracticeState => {
  const progress = loadProgress(dictionary);
  const pool = getPool(ids, progress);
  const last = readStorage(currentKey(dictionary));
  return { dictionary, progress, met: ids.length, ...(last !== null && pool.includes(last) ? { currentId: last, later: [] } : pick(dictionary, ids, pool, null, [])) };
};

/** Practice flow of all lists. Only the entries in `metIds` are asked. */
export const usePractice = (dictionary: string, ids: string[], metIds: string[]) => {
  const [stored, setState] = useState(() => start(dictionary, metIds));

  let state = stored;
  if (stored.dictionary !== dictionary) {
    state = start(dictionary, metIds);
    setState(state);
  }
  const pool = getPool(metIds, state.progress);
  const newest = getNewest(getDictionaryMode(dictionary), metIds);
  // New ones were chosen, and an older one is on the screen
  const isOld =
    metIds.length > state.met && state.currentId !== null && !newest.includes(state.currentId) && newest.some(id => pool.includes(id));
  if (pool.length > 0 && (state.currentId === null || !pool.includes(state.currentId) || isOld)) {
    state = { ...state, met: metIds.length, ...pick(dictionary, metIds, pool, null, state.later) };
    setState(state);
  } else if (metIds.length !== state.met) {
    state = { ...state, met: metIds.length };
    setState(state);
  }
  const { progress, currentId, later } = state;

  useEffect(() => {
    if (dictionary && currentId !== null) writeStorage(currentKey(dictionary), currentId);
  }, [dictionary, currentId]);

  /** Shows the saved progress, which another tab may have changed too. */
  const show = (moveOn: boolean, waiting = later) => {
    const latest = loadProgress(dictionary);
    const left = getPool(metIds, latest);
    const keepCurrent = !moveOn && currentId !== null && left.includes(currentId);
    setState({ dictionary, progress: latest, met: metIds.length, ...(keepCurrent ? { currentId, later: waiting } : pick(dictionary, metIds, left, currentId, waiting)) });
  };

  // Another tab changed this dictionary: take over its progress, keep the current word if it is still valid
  useEffect(() => onStorageChange(progressKey(dictionary), () => show(false)));

  const mode = getDictionaryMode(dictionary);
  const learned = new Set(progress.learned);
  const known = new Set(progress.known);
  const playIfFinished = () => {
    if (getPool(ids, loadProgress(dictionary)).length === 0) playSound('finished');
  };

  const learn = (id: string) => {
    const latest = loadProgress(dictionary);
    const isNew = !latest.learned.includes(id);
    if (mode) {
      (isNew ? recordLearned : recordAnswered)(mode, id);
      markKnown(mode, id);
    }
    if (!isNew) return;
    saveProgress(dictionary, markLearned(latest, id));
    show(id === currentId);
    playIfFinished();
  };

  /** "I know it": it is not asked any more. */
  const know = (id: string) => {
    setKnown(dictionary, id, true);
    show(id === currentId);
    playSound('next');
    playIfFinished();
  };

  return {
    currentId,
    learnedIds: ids.filter(id => learned.has(id)),
    knownIds: ids.filter(id => known.has(id)),
    isCompleted: pool.length === 0,
    /** False for the last one: there is nothing to show before it. */
    canPutOff: pool.length > 1,
    learnCurrent: () => {
      if (currentId) learn(currentId);
    },
    /** Any word of the list that was typed. The other exercises have an order of their own. */
    learn,
    know,
    knowCurrent: () => {
      if (currentId) know(currentId);
    },
    /** "Later": it comes after all the others. */
    putOffCurrent: () => {
      if (!currentId) return;
      if (mode) setInTask(`${mode}:${currentId}`, false);
      playSound('skipped');
      show(true, [...later.filter(id => id !== currentId), currentId]);
    },
    /** The answer was in the sentence: it is practice, but the word is not learned. It is not asked again in this round. */
    copyCurrent: () => {
      if (!currentId) return;
      if (mode) recordAnswered(mode, currentId);
      mergeExercises(dictionary, { copied: [currentId] });
      show(true);
      if (pool.length === 1) playSound('finished');
    },
    /** Shows another item and leaves this one for later, without a mark. Used after "Show answer". */
    postponeCurrent: (isShown = true) => {
      if (mode && currentId) markHelped(mode, currentId, isShown);
      show(true);
    },
    /** Shows progress that was changed outside, for example restored from a file. */
    refresh: () => show(false),
    /** Clears several dictionaries; the current one is updated on the screen too. */
    resetMany: (dictionaries: { name: string; ids: string[] }[]) => {
      for (const { name, ids: own } of dictionaries) {
        clearRounds(name);
        clearExercises(name);
        saveProgress(name, EMPTY);
        const kind = getDictionaryMode(name);
        if (!kind) continue;
        const keys = own.map(id => `${kind}:${id}` as const);
        removeDifficult(keys);
        forgetMissed(keys);
      }
      if (dictionaries.some(({ name }) => name === dictionary)) show(true, []);
    },
  };
};

export type Practice = ReturnType<typeof usePractice>;

/** What a word or verb screen needs. A review has neither "Later" nor "I know it", and never shows the answer. */
export type PracticeActions = Pick<Practice, 'learnCurrent' | 'postponeCurrent'> &
  Partial<Pick<Practice, 'canPutOff' | 'putOffCurrent' | 'knowCurrent' | 'copyCurrent'>> & { missCurrent?: () => void };
