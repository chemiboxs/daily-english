import { useContext } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useSound } from '../hooks/useSound';
import { Mode } from '../types/vocabulary';
import { RESULT_SOUNDS } from '../utils/sounds';
import { markHelped } from './difficult';
import { recordAnswered, recordWrong } from './history';
import { usePending } from './pending';
import { Answer, stepsKey, useSteps } from './savedRound';
import { PracticeActions } from './usePractice';

interface GroupStepsOptions<Question> {
  mode: Mode;
  group: { id: string };
  practice: PracticeActions;
  isReview: boolean;
  createForReview: () => Question[];
  /** The same word once more, if possible in another sentence. */
  createAgain: (question: Question) => Question;
}

/** The questions of a group: Word Traps, prepositions and "Everyday talk" differ only in what they ask. */
export const useGroupSteps = <Question extends { step: string }>({ mode, group, practice, isReview, createForReview, createAgain }: GroupStepsOptions<Question>) => {
  // Empty until the learner has met the words. A review starts with the questions
  const { queue, setQueue, answer, setAnswer, isMissed, isShown, setMissed } = useSteps<Question>(
    isReview ? undefined : stepsKey(mode, group.id),
    group,
    () => (isReview ? createForReview() : [])
  );
  const entry = useContext(EntryContext);
  const play = useSound();
  const question = queue[0] as Question | undefined;
  const isAnswered = answer.result !== null;

  const finish = () => {
    if (isReview && isMissed) return practice.postponeCurrent(isShown);
    // A new group is learned even with mistakes, because missed words come up again until they are right
    if (!isReview && isShown) markHelped(mode, group.id, true, true);
    practice.learnCurrent();
  };
  // The last answer counts even without "Next"
  const save = usePending(answer.result === 'correct' && queue.length === 1 ? finish : undefined);

  return {
    question,
    queue,
    setQueue,
    answer,
    isAnswered,
    /** Something was typed or placed. */
    change: (change: Partial<Answer>) => !isAnswered && setAnswer(current => ({ ...current, hint: '', ...change })),
    settle: (result: NonNullable<Answer['result']>, change: Partial<Answer> = {}) => {
      setAnswer(current => ({ ...current, hint: '', ...change, result }));
      play(RESULT_SOUNDS[result]);
      if (result === 'wrong' && entry) recordWrong(entry);
      // It is practiced even if the last step is never reached
      if (result === 'correct') recordAnswered(mode, group.id);
      else setMissed(result === 'shown');
    },
    /** The learner tries again. */
    reject: (hint: string) => {
      play('wrong');
      if (entry) recordWrong(entry);
      setAnswer(current => ({ ...current, hint }));
    },
    /** Nothing was answered yet, so it is no mistake. */
    remind: (hint: string) => setAnswer(current => ({ ...current, hint })),
    next: () => {
      if (!question) return;
      play('next');
      const rest = queue.slice(1);
      // A missed word comes up again at the end of the same step
      if (answer.result !== 'correct') {
        const later = rest.findIndex(({ step }) => step !== question.step);
        rest.splice(later === -1 ? rest.length : later, 0, createAgain(question));
      }
      if (rest.length > 0) setQueue(rest);
      else save();
    },
    finish,
  };
};
