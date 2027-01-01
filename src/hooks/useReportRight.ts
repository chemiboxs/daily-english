import { useEffect } from 'react';

/** Tells the bar above that a right answer waits for "Next", or not any more. `id` is the word on the screen. */
export const useReportRight = (isRight: boolean, id: string, onRight: ((isRight: boolean) => void) | undefined): void =>
  useEffect(() => {
    onRight?.(isRight);
    return () => onRight?.(false);
    // The function is only a setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRight, id]);
