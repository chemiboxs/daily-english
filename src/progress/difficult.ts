import { Dictionary, dictionaries } from '../dictionaries';
import { Mode } from '../types/vocabulary';
import { shuffle } from '../utils/shuffle';
import { readStorage, writeStorage } from '../utils/storage';
import { EntryKey, recordAnswered, recordMissed, recordRight, setInTask } from './history';
import { getToday, loadProgress } from './progress';

/**
 * Words of all lists whose answer had to be shown. "Tricky words" asks only them. One leaves when it was answered
 * without help on two days; the day of the help does not count, because the answer has just been seen.
 */
const KEY = 'difficult';
const RIGHT_DAYS = 2;

interface DifficultWord {
  /** Day numbers, see getToday. */
  missedOn: number;
  /** The last day with a right answer, 0 if there is none since the help. */
  rightOn: number;
  rightDays: number;
}

export type DifficultWords = Record<EntryKey, DifficultWord>;

const findList = (key: EntryKey): Dictionary | undefined => {
  const [mode, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  return dictionaries.find(dictionary => dictionary.mode === mode && dictionary.ids.includes(id));
};

/** Takes only what is valid from saved data. */
export const parseDifficult = (value: unknown): DifficultWords => {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      ([key, word]) =>
        [word?.missedOn, word?.rightOn, word?.rightDays].every(Number.isInteger) && findList(key as EntryKey)
    )
  );
};

export const loadDifficult = (): DifficultWords => {
  try {
    return parseDifficult(JSON.parse(readStorage(KEY) ?? 'null'));
  } catch {
    return {};
  }
};

const save = (words: DifficultWords): void => writeStorage(KEY, JSON.stringify(words));

/** The answer had to be shown, or a review was wrong. With `isLearned` the group is marked as learned right after it. */
export const markHelped = (mode: Mode, id: string, isShown = true, isLearned = false): void => {
  (isShown ? recordMissed : recordAnswered)(mode, id);
  setInTask(`${mode}:${id}`, isLearned);
  save({ ...loadDifficult(), [`${mode}:${id}`]: { missedOn: getToday(), rightOn: 0, rightDays: 0 } });
};

/** The answer was right, in any kind of practice. */
export const markKnown = (mode: Mode, id: string): void => {
  const key: EntryKey = `${mode}:${id}`;
  recordRight(key);
  const { [key]: word, ...others } = loadDifficult();
  const today = getToday();
  if (!word || word.rightOn === today) return;
  const rightDays = word.rightDays + (today > word.missedOn ? 1 : 0);
  save(rightDays >= RIGHT_DAYS ? others : { ...others, [key]: { ...word, rightOn: today, rightDays } });
};

/** The learner knows them after all, or their progress was reset. */
export const removeDifficult = (keys: EntryKey[]): void =>
  save(Object.fromEntries(Object.entries(loadDifficult()).filter(([key]) => !keys.includes(key as EntryKey))));

export const countDifficult = (): number => Object.keys(loadDifficult()).length;

const collect = (isAsked: (word: DifficultWord) => boolean): { dictionary: Dictionary; id: string }[] =>
  (Object.entries(loadDifficult()) as [EntryKey, DifficultWord][])
    .filter(([, word]) => isAsked(word))
    .sort(([, a], [, b]) => Math.max(a.missedOn, a.rightOn) - Math.max(b.missedOn, b.rightOn))
    .flatMap(([key]) => {
      const dictionary = findList(key);
      return dictionary ? [{ dictionary, id: key.slice(key.indexOf(':') + 1) }] : [];
    });

/** Words to practice now, the longest waiting first. Those that were right today wait for another day. */
export const collectDifficult = () => collect(({ rightOn }) => rightOn !== getToday());

/** When all were right today, the learner may take one more round of any of them. It brings no word closer to leaving. */
export const collectTricky = () => {
  const waiting = collectDifficult();
  return waiting.length > 0 ? waiting : shuffle(collect(() => true));
};

/** What the learner knows is never tricky. */
export const dropKnownDifficult = (): void =>
  save(
    Object.fromEntries(
      Object.entries(loadDifficult()).filter(([key]) => {
        const list = findList(key as EntryKey);
        return list && !loadProgress(list.name).known.includes(key.slice(key.indexOf(':') + 1));
      })
    )
  );

/** Adds the words of a progress file. The latest answer counts. */
export const mergeDifficult = (other: DifficultWords): void => {
  const words = loadDifficult();
  const lastAnswer = ({ missedOn, rightOn }: DifficultWord) => Math.max(missedOn, rightOn);
  for (const [key, word] of Object.entries(other) as [EntryKey, DifficultWord][]) {
    if (!words[key] || lastAnswer(word) > lastAnswer(words[key])) words[key] = word;
  }
  save(words);
};
