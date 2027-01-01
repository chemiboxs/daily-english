import React from 'react';
import { PracticeActions } from '../progress/usePractice';
import { Button } from './Button';
import { PracticeControls } from './PracticeControls';

const Controls: React.FC<{ practice: PracticeActions }> = ({ practice }) => (
  <PracticeControls canPutOff={practice.canPutOff} onPutOff={practice.putOffCurrent} onKnow={practice.knowCurrent} />
);

/** Under "Look", the first step of a group. */
export const MeetActions: React.FC<{ practice: PracticeActions; onNext: () => void }> = ({ practice, onNext }) => (
  <div className="mt-5 flex flex-wrap items-center gap-2">
    <Button takesEnter onClick={onNext}>Next: Choose</Button>
    <Controls practice={practice} />
  </div>
);

interface GroupActionsProps {
  practice: PracticeActions;
  isAnswered: boolean;
  /** The input has a "Next" of its own. */
  hasInput: boolean;
  onNext: () => void;
  /** Without it there is no "Show answer". */
  onShowAnswer?: () => void;
  children?: React.ReactNode;
}

/** Under a question of a group. */
export const GroupActions: React.FC<GroupActionsProps> = ({ practice, isAnswered, hasInput, onNext, onShowAnswer, children }) => (
  <div className="flex h-12 items-center gap-2">
    {isAnswered ? (
      !hasInput && (
        <Button autoFocus onClick={onNext}>
          Next
        </Button>
      )
    ) : (
      <div className="-ml-3 flex flex-wrap">
        {onShowAnswer && (
          <button type="button" onMouseDown={e => e.preventDefault()} onClick={onShowAnswer} className="text-button">
            Show answer
          </button>
        )}
        {children}
        <Controls practice={practice} />
      </div>
    )}
  </div>
);
