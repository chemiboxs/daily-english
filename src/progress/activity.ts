import { useEffect } from 'react';
import { addTime } from './history';

/** Time that belongs to no list: reviews, the mix, games and finished lists. */
export const REVIEW = 'review';

/** A pause up to this long is thinking or listening. A longer one is idle, and none of it is counted. */
const LONGEST_PAUSE = 60_000;
/** Time is saved in portions, not at every key. */
const PORTION = 5_000;

let target: string | undefined;
let lastAction: number | undefined;
let unsaved = 0;

/** Saves the time counted so far. */
const saveTime = (): void => {
  const seconds = unsaved / 1000;
  unsaved = 0;
  if (!target || seconds <= 0) return;
  addTime(target, seconds);
};

/** Also called while a long text is read, when the learner has nothing to tap. */
export const handleAction = (): void => {
  if (!target) return;
  const now = Date.now();
  const pause = lastAction === undefined ? 0 : now - lastAction;
  if (pause > 0 && pause <= LONGEST_PAUSE) unsaved += pause;
  lastAction = now;
  if (unsaved >= PORTION) saveTime();
};

const handleVisibility = (): void => {
  if (document.visibilityState !== 'hidden') return;
  handleAction();
  saveTime();
  lastAction = undefined;
};

/** The list on the screen, REVIEW, or undefined while nothing is practiced. */
const setTimedList = (name: string | undefined): void => {
  if (name === target) return;
  saveTime();
  target = name;
  lastAction = Date.now();
};

/** Counts the time of what this screen shows. With undefined nothing changes, so another component can count. */
export const useTimedList = (name: string | undefined): void =>
  useEffect(() => {
    if (name === undefined) return;
    setTimedList(name);
    return () => setTimedList(undefined);
  }, [name]);

/** Listens to everything the learner does. The capture phase comes before the app handles an answer. */
export const startTiming = (): void => {
  for (const action of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove']) {
    window.addEventListener(action, handleAction, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('pagehide', saveTime);
};
