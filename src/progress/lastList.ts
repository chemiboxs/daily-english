import { getRules } from '../modes';
import { getDictionaryMode } from '../utils/dictionarySchema';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';

/** The list that was practiced last, for "Continue". Only opening a list does not change it. */
const KEY = 'lastList';

let shown: string | undefined;

/** The alphabet is an extra, so "Continue" goes on with the list before it. */
const isOffered = (name: string): boolean => {
  const mode = getDictionaryMode(name);
  return mode === null || !getRules(mode).isExtra;
};

/** The list on the screen, or undefined in reviews and on the other screens. */
export const setShownList = (name: string | undefined): void => {
  shown = name;
};

/** Something was answered or chosen. */
export const markPracticed = (): void => {
  if (shown !== undefined && isOffered(shown) && readStorage(KEY) !== shown) writeStorage(KEY, shown);
};

export const loadLastList = (): string | null => {
  const name = readStorage(KEY);
  return name !== null && isOffered(name) ? name : null;
};

/** Before December 28, 2026 the list opened last was offered. */
export const keepLastList = (name: string): void => {
  if (loadLastList() === null && isOffered(name)) writeStorage(KEY, name);
};

/** For "Reset progress". */
export const clearLastList = (): void => removeStorage(KEY);
