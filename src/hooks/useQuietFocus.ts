import { useLayoutEffect, useRef } from 'react';
import { hasKeyboard } from '../typing';

/** On a phone the keyboard would cover the page. A computer window can be narrow too, above all when the page is zoomed. */
export const canFocusField = (): boolean => window.innerWidth >= 768 || hasKeyboard();

/** Nothing has the focus, or something that was just switched off. */
export const isFocusLost = (): boolean => {
  const focused = document.activeElement;
  return !focused || focused === document.body || focused.matches(':disabled');
};

/** Takes the focus when it appears, like `autoFocus`, but the page stays where it is: the browser would scroll to it. */
export const useQuietFocus = <T extends HTMLElement>(isOn = true) => {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (isOn) ref.current?.focus({ preventScroll: true });
    // Only when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
};
