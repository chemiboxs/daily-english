import { Dictionary, dictionaries } from '../dictionaries';
import { getBasketItems } from '../games';
import { Mode } from '../types/vocabulary';
import { getDictionaryMode } from '../utils/dictionarySchema';
import { protectStorage, readStorage, removeStorage, writeStorage } from '../utils/storage';
import { getToday } from './progress';
import { markPracticed } from './lastList';

/** What was practiced on each day, for the summary. Older weeks are dropped. */
const KEY = 'history';
/** This week and the ones before it. */
const KEPT_WEEKS = 4;

/** An entry of any list: "words:12". Ids are unique only among lists of one kind. */
export type EntryKey = `${Mode}:${string}`;

export interface Day {
  /** Everything that was answered, with or without help. */
  answered: EntryKey[];
  learned: EntryKey[];
  reviewed: number;
  remembered: number;
  /** How many times the answer had to be shown. */
  missed: Record<EntryKey, number>;
  /** How many wrong answers were checked. */
  wrong: Record<EntryKey, number>;
  /** Right at once after the last mistake, so they need no more practice. Older days have none. */
  solved: EntryKey[];
  /** Marked with "I know it". */
  known: EntryKey[];
  /** Finished daily mixes. */
  mixes: number;
  /** How many times the learner tapped a speaker button and listened to the end. */
  heard: Record<EntryKey, number>;
  /** Done in the exercises that do not mark words as learned, by the name of the list and the exercise. */
  exercises: Record<string, Record<string, string[]>>;
  /** Seconds of active practice by the name of the list. */
  time: Record<string, number>;
}

interface History {
  /** The first day that was counted. */
  since: number;
  days: Record<number, Day>;
}

const EMPTY_DAY: Day = { answered: [], learned: [], reviewed: 0, remembered: 0, missed: {}, wrong: {}, solved: [], known: [], mixes: 0, heard: {}, exercises: {}, time: {} };

/** Monday of the week of this day. Day 0, 1 January 1970, was a Thursday. */
const getMonday = (day: number): number => day - ((day + 3) % 7);

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const toNumber = (value: unknown): number => (typeof value === 'number' && value > 0 && Number.isFinite(value) ? value : 0);
const toKeys = <T extends string>(value: unknown): T[] => (Array.isArray(value) ? value.filter((key): key is T => typeof key === 'string') : []);
const toCounts = (value: unknown): Record<string, number> =>
  isRecord(value) ? Object.fromEntries(Object.entries(value).filter(([, count]) => toNumber(count) > 0) as [string, number][]) : {};

/** A damaged part counts as empty: otherwise the home screen could not open any more. */
const parseDay = (value: unknown): Day => {
  const day = isRecord(value) ? value : {};
  const exercises = Object.entries(isRecord(day.exercises) ? day.exercises : {});
  return {
    answered: toKeys(day.answered),
    learned: toKeys(day.learned),
    reviewed: toNumber(day.reviewed),
    remembered: toNumber(day.remembered),
    missed: toCounts(day.missed),
    wrong: toCounts(day.wrong),
    solved: toKeys(day.solved),
    known: toKeys(day.known),
    mixes: toNumber(day.mixes),
    heard: toCounts(day.heard),
    exercises: Object.fromEntries(
      exercises.map(([list, own]) => [list, Object.fromEntries(Object.entries(isRecord(own) ? own : {}).map(([name, ids]) => [name, toKeys<string>(ids)]))])
    ),
    time: toCounts(day.time),
  };
};

const load = (): History => {
  try {
    const saved = JSON.parse(readStorage(KEY) ?? 'null');
    if (Number.isInteger(saved?.since) && isRecord(saved.days)) {
      return { since: saved.since, days: Object.fromEntries(Object.entries(saved.days).map(([day, data]) => [day, parseDay(data)])) };
    }
  } catch {
    // Not readable: start again
  }
  return { since: getToday(), days: {} };
};

const update = (change: (day: Day) => Day): void => {
  const today = getToday();
  const { since, days } = load();
  const kept = Object.entries(days).filter(([day]) => Number(day) >= getMonday(today) - 7 * (KEPT_WEEKS - 1));
  const next = { ...Object.fromEntries(kept), [today]: change({ ...EMPTY_DAY, ...days[today] }) };
  writeStorage(KEY, JSON.stringify({ since, days: next }));
};

export const clearHistory = (): void => {
  removeStorage(KEY);
  // The times of whole lists, kept until December 2026
  removeStorage('listTime');
};

/** Like `update`, for something the learner answered or chose. */
const updatePracticed: typeof update = change => {
  update(change);
  markPracticed();
  protectStorage();
};

const addKey = (keys: EntryKey[], key: EntryKey): EntryKey[] => (keys.includes(key) ? keys : [...keys, key]);
const without = (keys: EntryKey[], key: EntryKey): EntryKey[] => keys.filter(other => other !== key);
const addOne = (counts: Record<EntryKey, number>, key: EntryKey) => ({ ...counts, [key]: (counts[key] ?? 0) + 1 });

export const recordAnswered = (mode: Mode, id: string): void =>
  updatePracticed(day => ({ ...day, answered: addKey(day.answered, `${mode}:${id}`) }));

export const recordLearned = (mode: Mode, id: string): void => {
  recordAnswered(mode, id);
  update(day => ({ ...day, learned: addKey(day.learned, `${mode}:${id}`) }));
};

/** It was marked as learned by mistake. */
export const forgetLearned = (key: EntryKey): void => {
  const { since, days } = load();
  const next = Object.fromEntries(Object.entries(days).map(([day, data]) => [day, { ...data, learned: without(data.learned, key) }]));
  writeStorage(KEY, JSON.stringify({ since, days: next }));
};

/** Entries with a mistake in the task on the screen. To correct it there is not yet a right answer. */
const inTask = new Set<EntryKey>();

/** `isOver` is for tasks with one try: the next answer is a new one. */
export const recordWrong = (key: EntryKey, isOver = false): void => {
  if (!isOver) inTask.add(key);
  updatePracticed(day => ({ ...day, wrong: addOne(day.wrong, key), solved: without(day.solved, key) }));
};

/** A task that was given up is over, and the next answer is a new one. A new group is learned in spite of a shown answer. */
export const setInTask = (key: EntryKey, isOpen: boolean): void => void (isOpen ? inTask.add(key) : inTask.delete(key));

/** A right answer. It leaves "Practice these again", unless a mistake was only corrected. */
export const recordRight = (key: EntryKey): void => {
  if (inTask.delete(key)) return;
  update(day => (day.solved.includes(key) ? day : { ...day, solved: [...day.solved, key] }));
};

export const recordKnown = (key: EntryKey, isKnown: boolean): void =>
  updatePracticed(day => ({ ...day, known: isKnown ? addKey(day.known, key) : day.known.filter(other => other !== key) }));

export const recordMix = (): void => update(day => ({ ...day, mixes: day.mixes + 1 }));

export const recordHeard = (key: EntryKey): void => update(day => ({ ...day, heard: addOne(day.heard, key) }));

export const recordExercise = (list: string, exercise: string, id: string): void => {
  const mode = getDictionaryMode(list);
  // To choose a word is no answer, and a basket holds only one phrase of its group
  if (mode && mode !== 'prepositions' && exercise !== 'meet') recordRight(`${mode}:${id}`);
  updatePracticed(day => {
    const own = day.exercises[list] ?? {};
    const ids = [...new Set([...(own[exercise] ?? []), id])];
    return { ...day, exercises: { ...day.exercises, [list]: { ...own, [exercise]: ids } } };
  });
};

/** The choice was undone. */
export const forgetExercise = (list: string, exercise: string, id: string): void =>
  update(day => {
    const own = day.exercises[list] ?? {};
    return { ...day, exercises: { ...day.exercises, [list]: { ...own, [exercise]: (own[exercise] ?? []).filter(other => other !== id) } } };
  });

export const addTime = (list: string, seconds: number): void =>
  update(day => ({ ...day, time: { ...day.time, [list]: (day.time[list] ?? 0) + seconds } }));

/** The answer had to be shown. */
export const recordMissed = (mode: Mode, id: string): void => {
  recordAnswered(mode, id);
  update(day => ({ ...day, missed: addOne(day.missed, `${mode}:${id}`), solved: without(day.solved, `${mode}:${id}`) }));
};

export const recordReviewed = (mode: Mode, id: string, isRemembered: boolean): void => {
  recordAnswered(mode, id);
  update(day => ({
    ...day,
    reviewed: day.reviewed + 1,
    remembered: day.remembered + (isRemembered ? 1 : 0),
  }));
};

export interface HardEntry {
  key: EntryKey;
  wrong: number;
  /** How many times the answer had to be shown. */
  shown: number;
}

/** What was done today or in a week. */
export interface Period {
  firstDay: number;
  /** Set if counting began in the middle of this time or later. */
  since?: number;
  /** One for each day; undefined for a day without practice. */
  days: (Day | undefined)[];
  /** Seconds of active practice. */
  seconds: number;
  /** Everything that was answered in any exercise. */
  practiced: EntryKey[];
  /** Chosen to learn in "New". */
  chosen: EntryKey[];
  learned: EntryKey[];
  known: EntryKey[];
  /** How many of the practiced entries were also listened to. */
  listened: number;
  reviewed: number;
  remembered: number;
  mixes: number;
  /** Seconds in the sections that are not part of the summary. */
  apart: { title: string; seconds: number }[];
  /** Those with wrong or shown answers that were not right since, the most difficult first. */
  hard: HardEntry[];
  lists: Dictionary[];
}

export const getSeconds = ({ time }: Day): number => Object.values(time).reduce((sum, seconds) => sum + seconds, 0);

/** Entries of a list that were done in its exercises. To choose a word is no practice. Baskets hold short phrases, which belong to a group. */
const getExerciseKeys = (list: Dictionary, day: Day): EntryKey[] => {
  const { meet: _chosen, ...exercises } = day.exercises[list.name] ?? {};
  const ids = new Set(Object.values(exercises).flat());
  const own =
    list.mode === 'prepositions'
      ? list.items.filter(group => getBasketItems(group).some(({ id }) => ids.has(id))).map(({ id }) => id)
      : list.ids.filter(id => ids.has(id));
  return own.map(id => `${list.mode}:${id}` as const);
};

const getPracticed = (day: Day): EntryKey[] => [
  ...new Set([
    ...day.answered,
    ...(Object.keys({ ...day.wrong, ...day.missed }) as EntryKey[]),
    ...counted.flatMap(list => getExerciseKeys(list, day)),
  ]),
];

/** Entries that were chosen to learn. */
const getChosen = (day: Day): EntryKey[] =>
  counted.flatMap(list => (day.exercises[list.name]?.meet ?? []).filter(id => list.ids.includes(id)).map((id): EntryKey => `${list.mode}:${id}`));

const isListUsed = (day: Day, list: string): boolean => Object.values(day.exercises[list] ?? {}).some(ids => ids.length > 0);

/** The names of the time spent in Typing and in Grammar. */
export const TYPING = 'typing';
/** Named when tenses were the only topics. */
export const GRAMMAR = 'tenses';

const counted = dictionaries.filter(({ mode }) => mode !== 'letters');
const letterLists = new Set(dictionaries.filter(({ mode }) => mode === 'letters').map(({ name }) => name));

/** Alphabet, Typing and Grammar are extras: nothing done there counts in the summary, only their time is mentioned. */
const leaveOutExtras = (day: Day): Day => {
  const isCounted = (key: string) => !key.startsWith('letters:') && !letterLists.has(key) && key !== TYPING && key !== GRAMMAR;
  const keep = <T>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([key]) => isCounted(key)));
  return {
    ...day,
    answered: day.answered.filter(isCounted),
    learned: day.learned.filter(isCounted),
    known: day.known.filter(isCounted),
    missed: keep(day.missed),
    wrong: keep(day.wrong),
    heard: keep(day.heard),
    exercises: keep(day.exercises),
    time: keep(day.time),
  };
};

/** Was it right after its last mistake? Also if that was in a later week. */
const isSolved = (key: EntryKey, days: Record<number, Day>): boolean => {
  const last = (isThere: (day: Day) => boolean) => Math.max(-1, ...Object.keys(days).map(Number).filter(day => isThere(days[day])));
  const solved = last(day => day.solved.includes(key));
  return solved >= 0 && solved >= last(day => key in day.wrong || key in day.missed);
};

const getPeriod = (firstDay: number, length: number): Period => {
  const { since, days: saved } = load();
  const savedDays = Array.from({ length }, (_, i): Day | undefined => saved[firstDay + i]).filter(day => day !== undefined);
  const sumTime = (isIncluded: (name: string) => boolean) =>
    savedDays.flatMap(({ time }) => Object.entries(time)).reduce((total, [name, seconds]) => total + (isIncluded(name) ? seconds : 0), 0);
  // Opening the app and closing it again is no practice
  const days = Array.from({ length }, (_, i): Day | undefined => {
    const day = saved[firstDay + i] && leaveOutExtras(saved[firstDay + i]);
    const isPracticed = day && (day.mixes > 0 || [day.answered, day.known, day.wrong, day.heard].some(keys => Object.keys(keys).length > 0) || Object.keys(day.exercises).some(list => isListUsed(day, list)));
    return isPracticed ? day : undefined;
  });
  const active = days.filter(day => day !== undefined);
  const sum = (count: (day: Day) => number) => active.reduce((total, day) => total + count(day), 0);
  const practiced = [...new Set(active.flatMap(getPracticed))];
  const learned = [...new Set(active.flatMap(day => day.learned))];
  const keys = new Set(practiced);
  const heard = new Set(active.flatMap(day => Object.keys(day.heard)));
  const hard = practiced
    .map(key => ({ key, wrong: sum(day => day.wrong[key] ?? 0), shown: sum(day => day.missed[key] ?? 0) }))
    .filter(({ key, wrong, shown }) => wrong + shown > 0 && !isSolved(key, saved))
    .sort((a, b) => b.wrong + b.shown - a.wrong - a.shown);
  return {
    firstDay,
    since: since > firstDay ? since : undefined,
    days,
    seconds: sum(getSeconds),
    practiced,
    chosen: [...new Set(active.flatMap(getChosen))],
    learned,
    // One that was learned after all counts only there
    known: [...new Set(active.flatMap(day => day.known))].filter(key => !learned.includes(key)),
    listened: practiced.filter(key => heard.has(key)).length,
    reviewed: sum(day => day.reviewed),
    remembered: sum(day => day.remembered),
    mixes: sum(day => day.mixes),
    apart: [
      { title: 'Alphabet', seconds: sumTime(name => letterLists.has(name)) },
      { title: 'Grammar', seconds: sumTime(name => name === GRAMMAR) },
      { title: 'Typing', seconds: sumTime(name => name === TYPING) },
    ].filter(({ seconds }) => seconds > 0),
    hard,
    lists: counted.filter(list => active.some(day => isListUsed(day, list.name)) || list.ids.some(id => keys.has(`${list.mode}:${id}`))),
  };
};

export const getTodaySummary = (): Period => getPeriod(getToday(), 1);

/** The week before, to compare with. This week is not over, so only the same days of the last one count. Undefined if it was not counted as a whole or nothing was practiced. */
export const getWeekBefore = (weeksAgo: number): Period | undefined => {
  const today = getToday();
  const monday = getMonday(today);
  const period = getPeriod(monday - 7 * (weeksAgo + 1), weeksAgo === 0 ? today - monday + 1 : 7);
  return period.since === undefined && period.days.some(Boolean) ? period : undefined;
};

/** 0 is this week, 1 is the last one. */
export const getWeek = (weeksAgo: number): Period => getPeriod(getMonday(getToday()) - 7 * weeksAgo, 7);
