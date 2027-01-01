import { useState } from 'react';
import { TYPING_TEXTS } from '../typing';
import { readStorage, writeStorage } from '../utils/storage';

const TEXT_KEY = 'typingText';
const KEYS_KEY = 'typingKeys';

/** What was opened last in Typing. Kept, so that it is still there after the page is loaded again. */
export const useTypingChoice = () => {
  const [id, setId] = useState(() => readStorage(TEXT_KEY));
  /** The letters of the last practice of tricky keys, as "byp". */
  const [keys, setKeys] = useState(() => (readStorage(KEYS_KEY) ?? '').replace(/[^a-z]/g, ''));
  const index = TYPING_TEXTS.findIndex(({ text }) => text.id === id);

  return {
    id,
    keys,
    /** Undefined if nothing was opened yet, or if the text is not in the app any more. */
    item: index < 0 ? undefined : TYPING_TEXTS[index],
    next: index < 0 ? undefined : TYPING_TEXTS[index + 1],
    chooseText: (text: string) => {
      setId(text);
      writeStorage(TEXT_KEY, text);
    },
    chooseKeys: (letters: string[]) => {
      setKeys(letters.join(''));
      writeStorage(KEYS_KEY, letters.join(''));
    },
  };
};
