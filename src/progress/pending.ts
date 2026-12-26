import { useEffect, useRef } from 'react';

/** Answers on the screen that are given and wait for "Next". */
const waiting = new Set<() => void>();

/** Saves them now, for example before a reset. */
export const savePending = (): void => [...waiting].forEach(save => save());

/**
 * An answer counts even if the learner leaves without "Next". `action` saves it and moves on; it is undefined until there
 * is an answer. Returns the function for "Next", which runs the action only once.
 */
export const usePending = (action: (() => void) | undefined): (() => void) => {
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  });
  const save = useRef(() => {
    const run = latest.current;
    latest.current = undefined;
    run?.();
  }).current;

  useEffect(() => {
    const handle = () => document.visibilityState === 'hidden' && save();
    waiting.add(save);
    document.addEventListener('visibilitychange', handle);
    window.addEventListener('pagehide', save);
    return () => {
      waiting.delete(save);
      document.removeEventListener('visibilitychange', handle);
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [save]);
  return save;
};
