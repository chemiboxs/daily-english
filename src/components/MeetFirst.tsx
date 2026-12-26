import React from 'react';
import { countOf } from '../sections';
import { MEET_SIZE, MIN_PAIRS } from '../settings';
import { Button } from './Button';

interface MeetFirstProps {
  /** One entry: "idiom" */
  noun: string;
  /** How many were chosen to learn so far. */
  met: number;
  /** How many were not looked at yet. */
  fresh: number;
  /** Everything chosen so far is done in this exercise. */
  isDone: boolean;
  /** How many of the chosen ones can be asked here: some words have no sentence to build. */
  asked: number;
  /** One more round. */
  onRepeat?: () => void;
  onMeet: () => void;
  /** The button of the next exercise that has something to ask. */
  nextStep?: React.ReactNode;
}

/** Instead of an exercise that has nothing to ask: only what was chosen in "New" is asked. */
export const MeetFirst: React.FC<MeetFirstProps> = ({ noun, met, fresh, isDone, asked, onMeet, onRepeat, nextStep }) => {
  const isEmpty = asked === 0;
  const done = asked < met ? `${asked} of the ${countOf(met, noun)} you chose. The rest cannot be practiced this way` : `the ${countOf(met, noun)} you chose`;
  const [title, text] = !isDone
    ? met === 0
      ? [`Choose new ${noun}s first`, `Choose ${Math.min(MEET_SIZE, fresh)} to learn, then practice them here.`]
      : [`Choose one more ${noun}`, `Pairs need at least ${MIN_PAIRS} ${noun}s.`]
    : isEmpty
      ? ['Nothing to do here', `The ${countOf(met, noun)} you chose cannot be practiced this way. Go on with the next exercise.`]
      : ['Well done!', `This exercise is done for ${done}. ${countOf(fresh, `new ${noun}`)} left in this list.`];
  return (
    <>
      <h2 className="mt-2 text-[28px] font-bold leading-tight">{title}</h2>
      <p className="mb-6 mt-2 text-[19px] text-muted">{text}</p>
      <div className="flex flex-wrap items-center gap-2.5">
        {isDone && nextStep}
        <Button variant={isDone && nextStep ? 'outline' : 'primary'} takesEnter={!(isDone && nextStep)} onClick={onMeet}>
          Choose new {noun}s
        </Button>
        {isDone && !isEmpty && onRepeat && (
          <button type="button" onClick={onRepeat} className="text-button">
            Again
          </button>
        )}
      </div>
    </>
  );
};
