import React, { useState } from 'react';
import { clearSteps } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { Button } from './Button';

/** The rounds of a group with steps. A group that comes up twice in a row starts afresh, and a learned one is announced. */
export const useGroupRounds = (mode: string, id: string, names: string[], isReview: boolean, practice: PracticeActions) => {
  const [round, setRound] = useState(0);
  const [learned, setLearned] = useState<string[] | null>(null);
  const moveOn = (action: () => void) => {
    setRound(round + 1);
    action();
  };
  const startNext = (action: () => void) => () => {
    if (!isReview) clearSteps(mode, id);
    moveOn(action);
  };
  const { putOffCurrent } = practice;
  const actions: PracticeActions = {
    canPutOff: practice.canPutOff,
    learnCurrent: () => {
      if (!isReview) setLearned(names);
      startNext(practice.learnCurrent)();
    },
    postponeCurrent: (wasShown?: boolean) => startNext(() => practice.postponeCurrent(wasShown))(),
    // The steps that are done stay for later
    putOffCurrent: putOffCurrent && (() => moveOn(putOffCurrent)),
    knowCurrent: practice.knowCurrent && startNext(practice.knowCurrent),
  };
  return { round, learned, goOn: () => setLearned(null), actions };
};

export const GroupLearned: React.FC<{ names: string[]; noun: 'group' | 'set'; onNext: () => void }> = ({ names, noun, onNext }) => (
  <div role="status">
    <h2 className="mt-4 text-[28px] font-bold leading-tight">{noun === 'set' ? 'Set' : 'Group'} learned!</h2>
    <p className="mb-6 mt-2 text-[19px] text-muted">{names.join(', ')}</p>
    <Button autoFocus onClick={onNext}>
      Next {noun}
    </Button>
  </div>
);
