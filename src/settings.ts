import { useState } from 'react';
import { Mode } from './types/vocabulary';
import { loadSounds, saveSounds } from './utils/sounds';
import { readStorage, removeStorage, writeStorage } from './utils/storage';

/** The first theme is the default. Colors are in src/index.css; index.html applies the saved theme before drawing. */
export const THEMES = [
  { value: 'sage', label: 'Sage', page: '#e3e9e6' },
  { value: 'lavender', label: 'Lavender', page: '#e6e4ed' },
  { value: 'dark', label: 'Dark', page: '#1b2120' },
] as const;
type Theme = (typeof THEMES)[number]['value'];

/** The sentences in "Write", chosen there and the same for every list. Reviews and Daily mix always have the gap. */
export const SENTENCE_MODES = [
  { value: 'gap', label: 'Hide the answer', icon: 'hide', help: 'The sentence has a gap, and you can listen to it.' },
  { value: 'full', label: 'Show the answer', icon: 'show', help: 'The answer is in the sentence. Good for a first try or a quick look. Your progress doesn’t change.' },
  { value: 'listen', label: 'Listen only', icon: 'ear', help: 'The sentence is hidden. Listen to it.' },
] as const;
export type SentenceMode = (typeof SENTENCE_MODES)[number]['value'];

const load = <T extends string>(key: string, options: readonly { value: T }[]): T => {
  const saved = readStorage(key);
  return (options.find(option => option.value === saved) ?? options[0]).value;
};

export const loadTheme = (): Theme => load<Theme>('theme', THEMES);

export const applyTheme = (theme: Theme): void => {
  document.documentElement.dataset.theme = theme;
  const page = THEMES.find(({ value }) => value === theme)?.page ?? THEMES[0].page;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page);
};

/** How many new words, phrases or verbs are chosen before they are practiced. */
export const MEET_SIZE = 5;
/** One pair is no game. */
export const MIN_PAIRS = 2;

/** How the words of a list are practiced. The first one of a list is the default. Typing the answer marks them as learned. */
const TYPE = { value: 'type', label: 'Write' } as const;
const MEET = { value: 'meet', label: 'New' } as const;
/** Only for verbs: the form that fits. */
const CHOOSE = { value: 'choose', label: 'Choose' } as const;
const LISTEN = { value: 'listen', label: 'Listen' } as const;
const BUILD = { value: 'build', label: 'Make a sentence' } as const;
const PAIRS = { value: 'pairs', label: 'Pairs' } as const;
const STEPS = { value: 'steps', label: 'Learn' } as const;
const BASKETS = { value: 'baskets', label: 'Baskets' } as const;
/** The three rounds of a text, with numbers because they follow each other. */
const ROUNDS = [
  { value: 'listen', label: '1. Listen' },
  { value: 'follow', label: '2. Follow' },
  { value: 'read', label: '3. Read' },
] as const;
export type Exercise = 'follow' | 'read' | 'meet' | 'type' | 'choose' | 'build' | 'listen' | 'pairs' | 'steps' | 'baskets';

export interface ExerciseOption {
  value: Exercise;
  label: string;
}

export const EXERCISES: Partial<Record<Mode, readonly ExerciseOption[]>> = {
  // From easy to hard
  words: [MEET, PAIRS, LISTEN, BUILD, TYPE],
  phrases: [MEET, PAIRS, LISTEN, BUILD, TYPE],
  irregular: [MEET, CHOOSE, TYPE],
  letters: [MEET, LISTEN],
  shadowing: ROUNDS,
  prepositions: [STEPS, BASKETS],
};

/** Lists that begin with an introduction. In the other sections the steps begin with it. */
export const hasMeet = (mode: Mode): boolean => EXERCISES[mode]?.some(({ value }) => value === 'meet') ?? false;

/** Only what was met is asked. Many learners know most letters, so these may be tried at once. */
export const asksOnlyMet = (mode: Mode): boolean => hasMeet(mode) && mode !== 'letters';

/** The words chosen last: every exercise asks them before older ones. */
export const getNewest = (mode: Mode | null, metIds: string[]): string[] => (mode && asksOnlyMet(mode) ? metIds.slice(-MEET_SIZE) : []);

const listKey = (list: string) => `exerciseOf:${list}`;

/** The exercise used last in this list. Undefined if none was used yet. */
export const loadListExercise = (list: string, mode: Mode): Exercise | undefined => {
  const saved = readStorage(listKey(list));
  return (EXERCISES[mode] ?? []).find(({ value }) => value === saved)?.value;
};
export const saveListExercise = (list: string, exercise: Exercise): void => writeStorage(listKey(list), exercise);
export const clearListExercise = (list: string): void => removeStorage(listKey(list));

/** Each kind of list remembers its own exercise. */
export const useExercise = (mode: Mode) => {
  const [chosen, setChosen] = useState<Partial<Record<Mode, Exercise>>>({});
  return {
    exercise: chosen[mode] ?? load<Exercise>(`exercise:${mode}`, EXERCISES[mode] ?? [TYPE]),
    setExercise: (value: Exercise, target: Mode = mode) => {
      setChosen(current => ({ ...current, [target]: value }));
      writeStorage(`exercise:${target}`, value);
    },
  };
};

/** Settings that are the same for every dictionary. */
export const useSettings = () => {
  const [theme, setTheme] = useState(loadTheme);
  const [sentenceMode, setSentenceMode] = useState(() => load<SentenceMode>('sentences', SENTENCE_MODES));
  const [sounds, setSounds] = useState(loadSounds);

  return {
    theme,
    sentenceMode,
    sounds,
    setTheme: (value: Theme) => {
      setTheme(value);
      applyTheme(value);
      writeStorage('theme', value);
    },
    setSentenceMode: (value: SentenceMode) => {
      setSentenceMode(value);
      writeStorage('sentences', value);
    },
    setSounds: (on: boolean) => {
      setSounds(on);
      saveSounds(on);
    },
  };
};

export type Settings = ReturnType<typeof useSettings>;
