import { getDictionaryMode } from '../utils/dictionarySchema';
import { removeDifficult } from './difficult';
import { recordKnown } from './history';
import { changeKnown, loadProgress, saveProgress } from './progress';

/** "I know it", or the way back. A learned entry stays learned, so nothing changes for it. */
export const setKnown = (dictionary: string, id: string, isKnown: boolean): void => {
  const mode = getDictionaryMode(dictionary);
  const progress = loadProgress(dictionary);
  if (isKnown && progress.learned.includes(id)) return;
  saveProgress(dictionary, changeKnown(progress, id, isKnown));
  if (!mode) return;
  recordKnown(`${mode}:${id}`, isKnown);
  if (isKnown) removeDifficult([`${mode}:${id}`]);
};
