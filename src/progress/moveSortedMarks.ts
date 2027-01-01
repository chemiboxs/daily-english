import { Dictionary } from '../dictionaries';
import { readStorage, writeStorage } from '../utils/storage';
import { loadDone, mergeExercises } from './exercises';
import { loadProgress, saveProgress } from './progress';

/**
 * Marks and exercise results are stored per list, so they have to follow an entry that moves to another list. Each move runs once.
 * Marks of removed entries are dropped. The old records are only read, never deleted.
 */
const MOVES: { doneKey: string; from: string[]; isTarget: (dictionary: Dictionary) => boolean }[] = [
  {
    // 2026-12-25: phrases and verbs were sorted into new lists
    doneKey: 'phraseMarksMoved',
    from: [
      'collocations 1.phrases',
      'idioms.phrases',
      'phrasal verbs.phrases',
      'verbs.irreg.1',
      'verbs.irreg.2',
      'verbs.irreg.3',
      'verbs.irreg.4',
    ],
    isTarget: ({ mode }) => mode !== 'words',
  },
  {
    // 2026-12-25: camera, player, energy and battery moved to the new vocabularies 24 and 25
    doneKey: 'wordMarksMoved',
    from: ['vocabulary 12', 'vocabulary 14', 'vocabulary 15', 'vocabulary 16'],
    isTarget: ({ name }) => name === 'vocabulary 24' || name === 'vocabulary 25',
  },
  {
    // 2027-01-02: 208 words moved to the level that the published lists give them
    doneKey: 'levelMarksSorted',
    from: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 31, 32, 33, 34, 37, 38, 39, 40, 41, 42, 43, 45, 49].map(number => `vocabulary ${number}`),
    isTarget: ({ name }) => [14, 19, 43, 46, 54, 55, 56, 57, 58, 59, 60, 61, 62].some(number => name === `vocabulary ${number}`),
  },
];

export const moveSortedMarks = (dictionaries: Dictionary[]): void => {
  for (const { doneKey, from, isTarget } of MOVES) {
    if (readStorage(doneKey)) continue;

    const old = from.map(name => ({ progress: loadProgress(name), done: loadDone(name) }));
    for (const { name, ids: listIds } of dictionaries.filter(isTarget)) {
      const isHere = (id: string) => listIds.includes(id);
      for (const { done } of old) {
        const moved = Object.entries(done).map(([exercise, ids]) => [exercise, ids.filter(isHere)] as const);
        if (moved.some(([, ids]) => ids.length > 0)) mergeExercises(name, Object.fromEntries(moved));
      }
      const own = loadProgress(name);
      const sources = [...old.map(({ progress }) => progress), own];
      const learned = sources.flatMap(progress => progress.learned).filter(isHere);
      const known = sources.flatMap(progress => progress.known).filter(isHere);
      if (learned.length + known.length === 0) continue;
      // Repeated and unknown ids are cleaned up when the progress is loaded again
      saveProgress(name, { learned, known, reviews: Object.assign({}, ...sources.map(p => p.reviews)) });
    }
    writeStorage(doneKey, '1');
  }
};
