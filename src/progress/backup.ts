import { Dictionary, dictionaries } from '../dictionaries';
import { getDictionaryMode } from '../utils/dictionarySchema';
import { readStorage, writeStorage } from '../utils/storage';
import { DifficultWords, dropKnownDifficult, loadDifficult, mergeDifficult, parseDifficult } from './difficult';
import { Done, loadDone, mergeExercises } from './exercises';
import { keepLastList, loadLastList } from './lastList';
import { loadLevel, restoreLevel } from './level';
import { GrammarProgress, loadGrammar, mergeGrammar, parseGrammar } from './grammar';
import { TypingResults, loadTyping, mergeTyping, parseTyping } from './typing';
import { EMPTY, Progress, loadProgress, mergeProgress, parseProgress, progressKey, saveProgress } from './progress';

/** Progress lives only in this browser. A backup file keeps it safe and takes it to another device. */
const APP = 'english-learner-app';
/** Raise it only if older versions of the app could not read the new files. */
const FORMAT = 1;
const LAST_SAVED_KEY = 'lastBackup';
/** How many learned words are in the last file. */
const SAVED_COUNT_KEY = 'lastBackupLearned';
const LATER_KEY = 'backupLater';
/** The reminder comes when so many learned words are in no file, and the last file is so many days old. */
const MIN_UNSAVED = 20;
const REMIND_DAYS = 14;
const LATER_DAYS = 7;
const MAX_SIZE = 5_000_000;

export interface Backup {
  /** Missing if the file has no valid date. */
  savedAt?: Date;
  /** Progress by the name of the list, already sorted into the lists of this version. */
  progress: Map<string, Progress>;
  learned: number;
  known: number;
  /** What was done in the exercises, by the name of the list. Older files have none. */
  exercises: Map<string, Done>;
  /** Words for "Tricky words". Files from before it have none. */
  difficult: DifficultWords;
  /** The best results in Typing. Files from before it have none. */
  typing: TypingResults;
  /** The finished levels in Grammar. Files from before it have none. */
  grammar: GrammarProgress;
  /** The chosen level and the list for "Continue". Files from before January 2027 have none. */
  level: unknown;
  lastList: unknown;
}

const hasMarks = ({ learned, known }: Progress): boolean => learned.length > 0 || known.length > 0;

const createBackup = (): string => {
  const saved = dictionaries.map(({ name }) => [name, loadProgress(name)] as const);
  return JSON.stringify({
    app: APP,
    format: FORMAT,
    savedAt: new Date().toISOString(),
    progress: Object.fromEntries(saved.filter(([, progress]) => hasMarks(progress))),
    exercises: Object.fromEntries(dictionaries.map(({ name }) => [name, loadDone(name)] as const).filter(([, done]) => Object.keys(done).length > 0)),
    difficult: loadDifficult(),
    typing: loadTyping(),
    grammar: loadGrammar(),
    level: loadLevel(),
    lastList: loadLastList(),
  });
};

/** "english-progress-2026-12-25.json" */
const getFileName = (): string => {
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0'));
  return `english-progress-${date.join('-')}.json`;
};

const download = (file: File): void => {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

/** Returns false if the learner has closed the share window without saving. */
export const saveBackup = async (): Promise<boolean> => {
  const file = new File([createBackup()], getFileName(), { type: 'application/json' });
  // An app on the iPhone home screen cannot download files, but it can share them: "Save to Files"
  const canShare = window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] });
  if (canShare) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      download(file);
    }
  } else {
    download(file);
  }
  writeStorage(LAST_SAVED_KEY, new Date().toISOString());
  writeStorage(SAVED_COUNT_KEY, String(countAllLearned()));
  return true;
};

const toDate = (value: unknown): Date | undefined => {
  const date = new Date(typeof value === 'string' ? value : NaN);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

export const getLastSaved = (): Date | undefined => toDate(readStorage(LAST_SAVED_KEY));

const countAllLearned = (): number =>
  new Set(dictionaries.flatMap(({ name, mode }) => loadProgress(name).learned.map(id => `${mode}:${id}`))).size;

/** The number of learned words that a file would save, if it is time to remind the learner of it. */
export const countUnsaved = (): number | undefined => {
  const passed = (date: Date | undefined) => (date ? (Date.now() - date.getTime()) / 86_400_000 : Infinity);
  if (passed(getLastSaved()) < REMIND_DAYS || passed(toDate(readStorage(LATER_KEY))) < LATER_DAYS) return undefined;
  const learned = countAllLearned();
  const saved = Number(readStorage(SAVED_COUNT_KEY)) || 0;
  // After a reset the old file says nothing about the new progress
  const unsaved = learned < saved ? learned : learned - saved;
  return unsaved >= MIN_UNSAVED ? unsaved : undefined;
};

export const remindLater = (): void => writeStorage(LATER_KEY, new Date().toISOString());

/** A word may have moved to another list since the file was saved. Ids are unique only among lists of one kind. */
const findList = (name: string, id: string): Dictionary | undefined => {
  const mode = getDictionaryMode(name);
  const lists = dictionaries.filter(dictionary => dictionary.mode === mode && dictionary.ids.includes(id));
  return lists.find(dictionary => dictionary.name === name) ?? lists[0];
};

/** Throws an error with a message for the learner if the file is no backup. */
export const readBackup = async (file: File): Promise<Backup> => {
  const wrongFile = new Error('This is not a progress file of this app.');
  if (file.size > MAX_SIZE) throw wrongFile;
  let data: { app?: unknown; format?: unknown; savedAt?: unknown; progress?: unknown; exercises?: unknown; difficult?: unknown; typing?: unknown; grammar?: unknown; level?: unknown; lastList?: unknown } | null;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw wrongFile;
  }
  if (data?.app !== APP || !data.progress || typeof data.progress !== 'object') throw wrongFile;
  if (typeof data.format !== 'number' || data.format > FORMAT) {
    throw new Error('This file is from a newer version of the app. Reload the app and try again.');
  }

  const progress = new Map<string, Progress>();
  for (const [name, value] of Object.entries(data.progress)) {
    const saved = parseProgress(value);
    const add = (id: string, field: 'learned' | 'known') => {
      const list = findList(name, id);
      if (!list) return;
      const own = progress.get(list.name) ?? { ...EMPTY, learned: [], known: [], reviews: {} };
      own[field].push(id);
      if (field === 'learned' && saved.reviews[id]) own.reviews[id] = saved.reviews[id];
      progress.set(list.name, own);
    };
    saved.learned.forEach(id => add(id, 'learned'));
    saved.known.forEach(id => add(id, 'known'));
  }
  const exercises = new Map<string, Done>();
  for (const [name, value] of Object.entries(data.exercises ?? {})) {
    if (!value || typeof value !== 'object' || !dictionaries.some(list => list.name === name)) continue;
    const lists = Object.entries(value).filter(([, ids]) => Array.isArray(ids) && ids.every(id => typeof id === 'string'));
    if (lists.length > 0) exercises.set(name, Object.fromEntries(lists));
  }
  // A letter stands in several lists, but it is counted once
  const count = (field: 'learned' | 'known') =>
    new Set([...progress].flatMap(([name, list]) => list[field].map(id => `${getDictionaryMode(name)}:${id}`))).size;
  const backup = {
    savedAt: toDate(data.savedAt),
    progress,
    learned: count('learned'),
    known: count('known'),
    exercises,
    difficult: parseDifficult(data.difficult),
    typing: parseTyping(data.typing),
    grammar: parseGrammar(data.grammar),
    level: data.level,
    lastList: data.lastList,
  };
  if (backup.learned + backup.known + exercises.size + Object.keys(backup.typing).length + Object.keys(backup.grammar).length === 0) throw new Error('There is no progress in this file.');
  return backup;
};

/** Adds the progress of the file to the progress on this device. Nothing that is learned here is lost. */
export const restoreBackup = ({ progress, exercises, difficult, typing, grammar, level, lastList }: Backup): void => {
  // What was chosen on this device stays
  if (typeof lastList === 'string' && dictionaries.some(({ name }) => name === lastList)) keepLastList(lastList);
  restoreLevel(level);
  exercises.forEach((done, name) => mergeExercises(name, done));
  mergeDifficult(difficult);
  mergeTyping(typing);
  mergeGrammar(grammar);
  for (const [name, saved] of progress) {
    const isNew = readStorage(progressKey(name)) === null;
    saveProgress(name, isNew ? parseProgress(saved) : mergeProgress(loadProgress(name), saved));
  }
  dropKnownDifficult();
  // These are in a file already
  writeStorage(SAVED_COUNT_KEY, String(Math.max(Number(readStorage(SAVED_COUNT_KEY)) || 0, new Set([...progress].flatMap(([name, { learned }]) => learned.map(id => `${getDictionaryMode(name)}:${id}`))).size)));
};
