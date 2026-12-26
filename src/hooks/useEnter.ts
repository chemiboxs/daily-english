import { RefObject, useEffect } from 'react';

/** What has the focus and uses Enter itself. An answer that is switched off does not, and neither does the open tab. */
const USES_ENTER = 'a, button:enabled:not([data-chosen]), input, select, textarea, summary';

/**
 * Enter presses this button even when it has lost the focus: after a mistake learners tap the right answer or the text.
 * An open window comes first.
 */
export const useEnter = (ref: RefObject<HTMLButtonElement | null>, isOn: boolean): void => {
  useEffect(() => {
    if (!isOn) return;
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || event.defaultPrevented) return;
      // Hidden while the learner looks at an earlier word
      if (!ref.current?.offsetParent) return;
      if ((event.target as Element).closest?.(USES_ENTER) || document.querySelector('[aria-modal="true"]')) return;
      // Otherwise the same key press would also reach the field of the next question
      event.preventDefault();
      ref.current.click();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, [ref, isOn]);
};
