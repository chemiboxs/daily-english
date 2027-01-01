/**
 * localStorage wrapper. Every key is prefixed, because all GitHub Pages projects of one account share an origin.
 * If the browser refuses storage (blocked or full), values live in memory until the page is closed.
 */
// The first name of the app. It must stay, or everything learned would be lost
const PREFIX = 'english-learner-app:';
const memory = new Map<string, string>();
const watchers = new Set<() => void>();

/** False while something could not be saved, so that the learner is told before the page is closed. */
export const isStorageWorking = (): boolean => memory.size === 0;

/** Calls `listener` when that changes. Returns the unsubscribe function. */
export const onStorageWorking = (listener: () => void): (() => void) => {
  watchers.add(listener);
  return () => watchers.delete(listener);
};

const changeMemory = (change: () => void): void => {
  const before = isStorageWorking();
  change();
  if (isStorageWorking() !== before) watchers.forEach(watcher => watcher());
};

export const readStorage = (key: string): string | null => {
  const unsaved = memory.get(key);
  if (unsaved !== undefined) return unsaved;
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
};

export const writeStorage = (key: string, value: string): void => {
  try {
    localStorage.setItem(PREFIX + key, value);
    changeMemory(() => {
      memory.delete(key);
      // There is room again: what had to wait is saved too
      for (const [other, waiting] of memory) {
        localStorage.setItem(PREFIX + other, waiting);
        memory.delete(other);
      }
    });
  } catch {
    changeMemory(() => memory.set(key, value));
  }
};

export const removeStorage = (key: string): void => {
  changeMemory(() => memory.delete(key));
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // storage is unavailable, so there is nothing to remove
  }
};

/** Calls `listener` when another tab changes `key`. Returns the unsubscribe function. */
export const onStorageChange = (key: string, listener: () => void): (() => void) => {
  const handle = (event: StorageEvent) => {
    // event.key is null when the whole storage was cleared
    if (event.key === null || event.key === PREFIX + key) listener();
  };
  window.addEventListener('storage', handle);
  return () => window.removeEventListener('storage', handle);
};
