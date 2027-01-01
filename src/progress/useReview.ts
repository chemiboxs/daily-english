import { useState } from 'react';
import { playSound } from '../utils/sounds';
import { markKnown } from './difficult';
import { setInTask } from './history';
import { ReviewItem, allowMore, collectAgain, collectDue, keepMissed, recordAgain, recordReview } from './review';

interface ReviewState {
  /** The daily review of learned words, "Tricky words", or items chosen from a list or the summary. */
  kind: 'review' | 'difficult' | 'chosen';
  /** Items still to answer; the first one is on the screen. */
  queue: ReviewItem[];
  total: number;
  /** Items that were not right at once. They stay in the queue until they are right. */
  missed: ReviewItem[];
  isOpen: boolean;
}

const CLOSED: ReviewState = { kind: 'review', queue: [], total: 0, missed: [], isOpen: false };

const start = (kind: ReviewState['kind'], items?: ReviewItem[]): ReviewState => {
  const queue = kind === 'review' ? collectDue() : collectAgain(items);
  return { kind, queue, total: queue.length, missed: queue.filter(({ isMissed }) => isMissed), isOpen: queue.length > 0 };
};

/** Learned words that are due, and extra practice, which changes no review dates. */
export const useReview = () => {
  const [state, setState] = useState(CLOSED);
  const { kind, queue, total, missed, isOpen } = state;
  const record = kind === 'review' ? recordReview : recordAgain;
  const current: ReviewItem | undefined = queue[0];

  return {
    kind,
    current,
    isOpen,
    total,
    done: total - queue.length,
    missedCount: missed.length,
    /** After a wrong answer the phrase is written, not chosen again. */
    asksMeaning: current?.asksMeaning === true && !missed.includes(current),
    /** The word was typed correctly. After a miss the result is already saved. */
    learnCurrent: () => {
      if (!current) return;
      if (missed.includes(current)) markKnown(current.dictionary.mode, current.id);
      else record(current, true);
      if (kind === 'review') keepMissed(current, false);
      if (queue.length === 1) playSound('finished');
      // The review may have been closed a moment before
      setState(latest => ({ ...latest, queue: queue.slice(1) }));
    },
    /** It was not right: it comes up again at the end of this review, and tomorrow. */
    postponeCurrent: (isShown = true) => {
      if (!current) return;
      const isFirstMiss = !missed.includes(current);
      if (isFirstMiss) record(current, false, isShown);
      else setInTask(`${current.dictionary.mode}:${current.id}`, false);
      if (kind === 'review') keepMissed(current, true);
      // Verbs come last, so a missed word goes to the end of its own kind
      const rest = queue.slice(1);
      const next = rest.findIndex(item => item.dictionary.mode !== current.dictionary.mode);
      const end = next === -1 ? rest.length : next;
      setState(latest => ({
        ...latest,
        queue: [...rest.slice(0, end), current, ...rest.slice(end)],
        missed: isFirstMiss ? [...missed, current] : missed,
      }));
    },
    /** Today's review, or more words after it. */
    openReview: () => {
      allowMore();
      setState(start('review'));
    },
    openDifficult: () => setState(start('difficult')),
    openChosen: (items: ReviewItem[]) => setState(start('chosen', items)),
    close: () => setState(latest => ({ ...latest, isOpen: false })),
  };
};

export type Review = ReturnType<typeof useReview>;
