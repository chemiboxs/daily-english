import { useEffect, useMemo, useRef, useState } from 'react';
import { dictionaries } from '../dictionaries';
import { MEET_SIZE } from '../settings';
import { shuffle } from '../utils/shuffle';
import { readJson, readStorage, removeStorage, writeStorage } from '../utils/storage';

/**
 * A round that is not finished: a game, or the steps of a group. It stays when the learner opens another exercise,
 * leaves the list or loads the page again.
 */
const GAMES = ['meet', 'listen', 'pairs', 'baskets', 'build', 'choose', 'type'] as const;

/** What was already done in the game. It asks the rest of the list first. */
export interface GameProgress {
  doneIds: string[];
  markDone: (id: string) => void;
  /** What may be asked, the newest last. Undefined if the list has no "New": then everything. */
  metIds?: string[];
}

/** The words a game may ask, in random order: first those not done yet, and of them the ones met just now. */
export const orderWords = <T extends { id: string }>(words: T[], { doneIds, metIds }: Omit<GameProgress, 'markDone'>, last: string[]): T[] => {
  const recent = metIds?.slice(-MEET_SIZE) ?? [];
  const getRank = ({ id }: T) => (doneIds.includes(id) ? 4 : 0) + (recent.includes(id) ? 0 : 2) + (last.includes(id) ? 1 : 0);
  return shuffle(words.filter(({ id }) => !metIds || metIds.includes(id))).sort((a, b) => getRank(a) - getRank(b));
};

/** The next round is a new one. */
export const clearRound = (game: (typeof GAMES)[number], dictionary: string): void => removeStorage(gameKey(game, dictionary));

export const gameKey = (game: (typeof GAMES)[number], dictionary: string) => `round:${game}:${dictionary}`;
export const stepsKey = (mode: string, id: string) => `round:steps:${mode}:${id}`;

/** Changes with the content, so that a round with old sentences is not shown after an update of the app. */
const getVersion = (source: unknown): number => {
  let hash = 0;
  for (const letter of JSON.stringify(source)) hash = (hash * 31 + letter.codePointAt(0)!) | 0;
  return hash;
};

const load = <T>(key: string, version: number): T | undefined => {
  const saved = readJson(key);
  return saved?.version === version ? saved.state : undefined;
};

/**
 * Like useState. Without a key nothing is saved. The key must stay the same while the component is on the screen.
 * A new round is saved at once, so that another tab and back does not change the question. `isBegun` is false for steps:
 * a group that was only looked at is not begun.
 * The third function also saves while the learner is leaving, when an effect no longer runs.
 */
export const useSavedRound = <T>(key: string | undefined, source: unknown, create: () => T, isBegun = true) => {
  const [version] = useState(() => getVersion(source));
  const [state, setState] = useState<T>(() => (key && load<T>(key, version)) || create());
  const saved = useRef(isBegun ? undefined : state);
  useEffect(() => {
    if (!key || saved.current === state) return;
    saved.current = state;
    writeStorage(key, JSON.stringify({ version, state }));
  }, [key, version, state]);
  const keep = (next: T) => {
    saved.current = next;
    if (key) writeStorage(key, JSON.stringify({ version, state: next }));
    setState(next);
  };
  return [state, setState, keep] as const;
};

/**
 * The task of one word: its sentences, its puzzle and what was typed. It stays like a round, and another `item` gets a
 * new one. `restart` is for a word that is done with.
 */
export const useSavedTask = <T extends object>(key: string | undefined, item: unknown, create: () => T) => {
  const version = useMemo(() => getVersion(item), [item]);
  const [stored, setStored] = useState(() => ({ version, state: (key && load<T>(key, version)) || create() }));
  let current = stored;
  if (stored.version !== version) {
    current = { version, state: create() };
    setStored(current);
  }
  useEffect(() => {
    if (key) writeStorage(key, JSON.stringify(current));
  }, [key, current]);
  const restart = () => {
    // The learner may be leaving, and then the new task is not saved any more
    if (key) removeStorage(key);
    setStored({ version, state: create() });
  };
  return {
    task: current.state,
    change: (change: Partial<T>) => setStored(latest => ({ ...latest, state: { ...latest.state, ...change } })),
    restart,
    /** An action that leaves this word. Undefined if there is none. */
    leave: (action: (() => void) | undefined) =>
      action &&
      (() => {
        restart();
        action();
      }),
  };
};

const UNANSWERED = { value: '', picked: '', placed: [] as number[], result: null as null | 'correct' | 'wrong' | 'shown', hint: '' };
export type Answer = typeof UNANSWERED;

/** The questions of a group with steps. Reviews are short and are not saved: a group stays due until it is answered. */
export const useSteps = <Question>(key: string | undefined, group: unknown, create: () => Question[]) => {
  const [state, setState] = useSavedRound(key, group, () => ({ queue: create(), answer: UNANSWERED, isMissed: false, isShown: false }), false);
  return {
    ...state,
    // Rounds of older versions have no placed words
    answer: { ...UNANSWERED, ...state.answer },
    /** The next question starts without an answer. */
    setQueue: (queue: Question[]) => setState(current => ({ ...current, queue, answer: UNANSWERED })),
    setAnswer: (change: Answer | ((answer: Answer) => Answer)) =>
      setState(current => ({ ...current, answer: typeof change === 'function' ? change({ ...UNANSWERED, ...current.answer }) : change })),
    /** A wrong answer, or one that had to be shown. */
    setMissed: (isShown: boolean) => setState(current => ({ ...current, isMissed: true, isShown: current.isShown || isShown })),
  };
};

/** The group is finished or skipped, so next time it starts afresh. */
export const clearSteps = (mode: string, id: string): void => removeStorage(stepsKey(mode, id));

/** Was the group begun and not finished? */
export const hasSteps = (mode: string, id: string): boolean => readStorage(stepsKey(mode, id)) !== null;

/** For "Reset progress". */
export const clearRounds = (name: string): void => {
  for (const game of GAMES) removeStorage(gameKey(game, name));
  const dictionary = dictionaries.find(list => list.name === name);
  dictionary?.ids.forEach(id => clearSteps(dictionary.mode, id));
};
