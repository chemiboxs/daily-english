import { useEffect, useState } from 'react';
import { playSound } from '../utils/sounds';
import { onStorageChange } from '../utils/storage';
import { markKnown } from './difficult';
import { recordAnswered, recordMix, recordRight, setInTask } from './history';
import { MIX_KEY, Mix, MixQuestion, createChoice, createMix, dropFromMix, isKnownNow, loadMix, markMixed, saveMix } from './mix';
import { getToday, isDue, loadProgress } from './progress';
import { recordAgain, recordReview } from './review';

const getEnglish = ({ dictionary, id }: MixQuestion): string => {
  if (dictionary.mode === 'words' || dictionary.mode === 'phrases') {
    return dictionary.items.find(item => item.id === id)?.english ?? '';
  }
  if (dictionary.mode === 'irregular') {
    const verb = dictionary.items.find(item => item.id === id);
    return verb ? `${verb.base}, ${verb.past}, ${verb.participle}` : '';
  }
  return '';
};

/** Daily mix: ten questions from everything that was started. */
export const useMix = (isOnScreen: boolean) => {
  const [stored, setState] = useState(loadMix);
  // Another tab went on with it. The question on the screen stays
  useEffect(() => (isOnScreen ? undefined : onStorageChange(MIX_KEY, () => setState(loadMix()))), [isOnScreen]);
  const mix = stored && dropFromMix(stored, isKnownNow);
  const setMix = (next: Mix | null) => {
    saveMix(next);
    setState(next);
  };
  const current = mix?.queue[0];
  const isMissed = (question: MixQuestion) =>
    mix?.missed.some(({ mode, id }) => mode === question.dictionary.mode && id === question.id) ?? false;

  const answer = (isRight: boolean, isShown = true) => {
    if (!mix || !current) return;
    const { dictionary, id } = current;
    const isFirst = !isMissed(current);
    if (current.kind === 'choose') {
      recordAnswered(dictionary.mode, id);
      if (isRight) recordRight(`${dictionary.mode}:${id}`);
    } else if (isFirst) {
      // The daily review may have asked it since the mix was started
      const counts = current.isDue && isDue(loadProgress(dictionary.name), id, getToday());
      (counts ? recordReview : recordAgain)(current, isRight, isShown);
    } else if (isRight) markKnown(dictionary.mode, id);
    else setInTask(`${dictionary.mode}:${id}`, false);

    // The same entry again, if possible with another sentence
    const again = current.kind === 'choose' ? (createChoice(dictionary, id) ?? current) : { ...current, asksMeaning: false };
    const queue = [...mix.queue.slice(1), ...(isRight ? [] : [again])];
    if (queue.length === 0) {
      markMixed();
      recordMix();
      playSound('finished');
    }
    const english = getEnglish(current) || (current.kind === 'choose' ? current.answer : '');
    setMix({
      ...mix,
      queue,
      step: mix.step + 1,
      missed: !isRight && isFirst ? [...mix.missed, { mode: dictionary.mode, id, english }] : mix.missed,
    });
  };

  return {
    isOpen: mix !== null,
    isStarted: mix !== null && mix.step > 0 && mix.queue.length > 0 && mix.day === getToday(),
    current,
    step: mix?.step ?? 0,
    total: mix?.total ?? 0,
    done: mix ? mix.total - mix.queue.length : 0,
    missed: mix?.missed ?? [],
    answer,
    learnCurrent: () => answer(true),
    postponeCurrent: (isShown = true) => answer(false, isShown),
    /** Goes on with the mix of today if it is not finished. */
    start: () => {
      const latest = loadMix();
      const saved = latest && dropFromMix(latest, isKnownNow);
      if (saved && saved.queue.length > 0) return setState(saved);
      const queue = createMix();
      setMix({ day: getToday(), queue, total: queue.length, missed: [], step: 0 });
    },
    /** A mix that is not finished waits on the home screen. */
    close: () => {
      if (!current) setMix(null);
    },
    /** The words of these lists were reset. */
    discard: (lists: { name: string }[]) => {
      const drop = (latest: Mix) => dropFromMix(latest, ({ dictionary }) => lists.some(({ name }) => name === dictionary.name));
      // An answer may have been saved a moment before, so the mix of this render can be old
      const saved = loadMix();
      if (saved) saveMix(drop(saved));
      setState(latest => latest && drop(latest));
    },
  };
};

export type DailyMix = ReturnType<typeof useMix>;
