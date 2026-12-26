import { Dictionary } from '../dictionaries';
import { readStorage, writeStorage } from '../utils/storage';
import { loadDifficult } from './difficult';
import { mergeExercises } from './exercises';
import { progressKey } from './progress';

const DONE_KEY = 'skippedMoved';

/**
 * 2026-12-28: "Skip for now" became "Later", which leaves no mark, and words got "New". Skipped entries and words that
 * needed help were already seen, so they are asked again and are not shown as new. It runs once.
 */
export const moveSkipped = (dictionaries: Dictionary[]): void => {
  if (readStorage(DONE_KEY)) return;
  const difficult = loadDifficult();
  for (const { name, mode, ids } of dictionaries) {
    let skipped: unknown;
    try {
      skipped = JSON.parse(readStorage(progressKey(name)) ?? 'null')?.skipped;
    } catch {
      // Not readable: nothing to move
    }
    const seen = ids.filter(id => (Array.isArray(skipped) && skipped.includes(id)) || (mode === 'words' && difficult[`words:${id}`]));
    if (seen.length > 0 && (mode === 'words' || mode === 'phrases' || mode === 'irregular')) mergeExercises(name, { meet: seen });
  }
  writeStorage(DONE_KEY, '1');
};
