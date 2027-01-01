import { Dictionary, dictionaries } from '../dictionaries';
import { Mode } from '../types/vocabulary';
import { shuffle } from '../utils/shuffle';
import { readJson, removeStorage, writeStorage } from '../utils/storage';
import { collectTricky, loadDifficult, markHelped, markKnown } from './difficult';
import { EntryKey, recordAnswered, recordReviewed } from './history';
import { getToday, isDue, loadProgress, markReviewed, saveProgress } from './progress';

/** The most words that come up for review at once. Who wants more on the same day can take as many again. */
export const DAILY_LIMIT = 20;

/** The most words in one round of "Tricky words". */
export const AGAIN_LIMIT = 10;

/**
 * Reviews are counted from 0, so this is the one after three days. Only one of them asks for the meaning, because
 * choosing an answer is easier than remembering it.
 */
const MEANING_STEP = 1;

const hasMeaning = (dictionary: Dictionary, id: string): boolean =>
  dictionary.mode === 'phrases' && dictionary.items.some(item => item.id === id && item.meaning !== undefined && item.wrongMeanings !== undefined);

const COUNT_KEY = 'reviewedToday';
const MISSED_KEY = 'missedToday';

/** Verbs and mix-ups have other screens, so every kind is reviewed in one go. */
const ORDER: Mode[] = ['words', 'phrases', 'irregular', 'mixups', 'talk', 'prepositions'];

export interface ReviewItem {
  dictionary: Dictionary;
  id: string;
  /** This time it is asked what the phrase means, instead of writing it. */
  asksMeaning?: boolean;
  /** It was not right today. Its result is saved, and it stays in the review until it is right. */
  isMissed?: boolean;
}

const keyOf = ({ dictionary, id }: ReviewItem): EntryKey => `${dictionary.mode}:${id}`;

const loadMissed = (): string[] => {
  const saved = readJson(MISSED_KEY);
  return saved?.day === getToday() && Array.isArray(saved.keys) ? saved.keys : [];
};

/** Words of today's review that were not right yet. They wait there even if the learner leaves. */
export const keepMissed = (item: ReviewItem, isWaiting: boolean): void => {
  const others = loadMissed().filter(key => key !== keyOf(item));
  writeStorage(MISSED_KEY, JSON.stringify({ day: getToday(), keys: isWaiting ? [...others, keyOf(item)] : others }));
};

/** They are not learned any more, so they don't wait either. */
export const forgetMissed = (keys: EntryKey[]): void => {
  const missed = loadMissed();
  const left = missed.filter(key => !keys.includes(key as EntryKey));
  if (left.length < missed.length) writeStorage(MISSED_KEY, JSON.stringify({ day: getToday(), keys: left }));
};

/** How many were reviewed today, and how many may be. */
const loadDay = (): { count: number; limit: number } => {
  const saved = readJson(COUNT_KEY);
  if (saved?.day === getToday() && Number.isInteger(saved.count)) {
    return { count: saved.count, limit: Number.isInteger(saved.limit) ? saved.limit : DAILY_LIMIT };
  }
  return { count: 0, limit: DAILY_LIMIT };
};

const saveDay = (day: ReturnType<typeof loadDay>): void => writeStorage(COUNT_KEY, JSON.stringify({ day: getToday(), ...day }));

const arrange = (items: ReviewItem[]): ReviewItem[] =>
  ORDER.flatMap(mode => shuffle(items.filter(item => item.dictionary.mode === mode)));

/** Learned words of every list that are due, without the daily limit: the most urgent first. */
const findDue = (): { due: ReviewItem[]; missed: ReviewItem[] } => {
  const today = getToday();
  const difficult = loadDifficult();
  const missedKeys = new Set(loadMissed());
  const missed: ReviewItem[] = [];
  const due = dictionaries.flatMap(dictionary => {
    // Letters are only heard and picked, and texts are read aloud, which is no review
    if (dictionary.mode === 'letters' || dictionary.mode === 'shadowing') return [];
    const progress = loadProgress(dictionary.name);
    const learned = new Set(progress.learned);
    const isMissed = (id: string) => missedKeys.has(`${dictionary.mode}:${id}`);
    missed.push(...dictionary.ids.filter(id => learned.has(id) && isMissed(id)).map(id => ({ dictionary, id, isMissed: true })));
    return dictionary.ids
      .filter(id => learned.has(id) && !isMissed(id) && isDue(progress, id, today))
      .map(id => ({
        dictionary,
        id,
        asksMeaning: progress.reviews[id]?.step === MEANING_STEP && hasMeaning(dictionary, id),
        // One that was wrong the last time comes before all the others, as the learner was told
        day: progress.reviews[id]?.step === 0 && difficult[`${dictionary.mode}:${id}`] ? 0 : (progress.reviews[id]?.due ?? today),
      }));
  });
  return { due: due.sort((a, b) => a.day - b.day), missed };
};

/** Everything that waits for review, also what is left for the next days. */
export const countDue = (): number => {
  const { due, missed } = findDue();
  return due.length + missed.length;
};

/** How many more come for review tomorrow. What waits today is not counted. */
export const countDueTomorrow = (): number => {
  const tomorrow = getToday() + 1;
  return dictionaries
    .filter(({ mode }) => mode !== 'letters' && mode !== 'shadowing')
    .reduce((sum, { name, ids }) => {
      const { learned, reviews } = loadProgress(name);
      return sum + learned.filter(id => reviews[id]?.due === tomorrow && ids.includes(id)).length;
    }, 0);
};

/** Today's review: words that were wrong the last time and the longest waiting ones, in random order. */
export const collectDue = (): ReviewItem[] => {
  const { due, missed } = findDue();
  const { count, limit } = loadDay();
  const chosen = due.slice(0, Math.max(0, limit - count));
  // They were counted when they were asked for the first time
  return arrange([...chosen, ...missed]);
};

/** Today's part is done, and the learner wants more of those that wait. */
export const allowMore = (): void => {
  if (collectDue().length > 0 || countDue() === 0) return;
  const { count } = loadDay();
  saveDay({ count, limit: count + DAILY_LIMIT });
};

/** Words that needed help, a short round at a time. */
export const collectAgain = (items: ReviewItem[] = collectTricky()): ReviewItem[] => arrange(items.slice(0, AGAIN_LIMIT));

/** Saves the result of one review and counts it towards the daily limit. */
export const recordReview = (item: ReviewItem, isRemembered: boolean, isShown = true): void => {
  const { dictionary, id } = item;
  // It was reviewed in another tab a moment ago
  if (!isDue(loadProgress(dictionary.name), id, getToday())) return recordAgain(item, isRemembered, isShown);
  saveProgress(dictionary.name, markReviewed(loadProgress(dictionary.name), id, isRemembered));
  const { count, limit } = loadDay();
  saveDay({ count: count + 1, limit });
  recordReviewed(dictionary.mode, id, isRemembered);
  if (isRemembered) markKnown(dictionary.mode, id);
  else markHelped(dictionary.mode, id, isShown);
};

/** Extra practice changes neither the learned words nor their review dates. */
export const recordAgain = ({ dictionary, id }: ReviewItem, isRemembered: boolean, isShown = true): void => {
  recordAnswered(dictionary.mode, id);
  if (isRemembered) markKnown(dictionary.mode, id);
  else markHelped(dictionary.mode, id, isShown);
};

/** For "Reset progress": today's review begins again. */
export const clearReviewDay = (): void => {
  removeStorage(COUNT_KEY);
  removeStorage(MISSED_KEY);
};
