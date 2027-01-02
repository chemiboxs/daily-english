import { createContext } from 'react';

/** Opens the page "Word types" of Grammar. Missing where it can't be opened. */
export const WordTypesContext = createContext<(() => void) | undefined>(undefined);
