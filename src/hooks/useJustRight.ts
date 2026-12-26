import { useCallback, useEffect, useRef } from 'react';

/** An answer is accepted at its last letter. Many learners press Enter then, and must still see "Correct". */
const MOMENT = 600;

/** Tells whether the answer became right only a moment ago. */
export const useJustRight = (isCorrect: boolean): (() => boolean) => {
  const rightAt = useRef(0);
  useEffect(() => {
    rightAt.current = isCorrect ? Date.now() : 0;
  }, [isCorrect]);
  return useCallback(() => Date.now() - rightAt.current < MOMENT, []);
};
