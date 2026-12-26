import { useEffect, useRef } from 'react';

/** The open windows, the last one on top. Together they have one step in the history, so Back closes them and not the page. */
const windows: { current: () => void }[] = [];
/** What has to wait: a closed window is taking its step out of the history, which needs a moment. */
let waiting: (() => void)[] | null = null;

const isWindowStep = (): boolean => window.history.state?.isWindow === true;

/** Changes the history now, or as soon as the step of a closed window is gone. */
export const whenHistoryIsReady = (action: () => void): void => {
  if (waiting) waiting.push(action);
  else action();
};

const addStep = (): void => {
  if (windows.length > 0 && !isWindowStep()) window.history.pushState({ ...window.history.state, isWindow: true }, '');
};

const removeStep = (): void => {
  if (windows.length > 0 || waiting || !isWindowStep()) return;
  waiting = [];
  window.history.back();
};

window.addEventListener('popstate', () => {
  if (!waiting) {
    if (!isWindowStep()) windows[windows.length - 1]?.current();
    return;
  }
  const actions = waiting;
  waiting = null;
  actions.forEach(action => action());
});

/** The page was loaded again while a window was open. */
removeStep();

/** The Back button of the browser and of the phone closes the window. */
export const useBackToClose = (onClose: () => void): void => {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });

  useEffect(() => {
    windows.push(latest);
    whenHistoryIsReady(addStep);
    return () => {
      windows.splice(windows.indexOf(latest), 1);
      // Another window may open at the same moment, for example "Reset progress" from the settings
      queueMicrotask(removeStep);
    };
  }, []);
};
