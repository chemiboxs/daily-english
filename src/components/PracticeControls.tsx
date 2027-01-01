import React from 'react';
import { useSound } from '../hooks/useSound';

interface PracticeControlsProps {
  canPutOff?: boolean;
  /** Missing if there is no answer to show yet. */
  onShowAnswer?: () => void;
  /** Without it there is no "Later". */
  onPutOff?: () => void;
  /** Without it there is no "I know it". */
  onKnow?: () => void;
}

// Without this a click takes the focus from the input, which closes the keyboard on phones
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

export const PracticeControls: React.FC<PracticeControlsProps> = ({ canPutOff, onShowAnswer, onPutOff, onKnow }) => {
  const play = useSound();

  return (
    <>
      {onShowAnswer && (
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => {
            play('shown');
            onShowAnswer();
          }}
          className="text-button"
        >
          Show answer
        </button>
      )}
      {onPutOff && (
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onPutOff}
          disabled={!canPutOff}
          title={canPutOff ? 'It comes again after the others' : 'This is the last one left'}
          className="text-button"
        >
          Later
        </button>
      )}
      {onKnow && (
        <button type="button" onMouseDown={keepFocus} onClick={e => e.detail < 2 && onKnow()} title="It will not be asked any more" className="text-button">
          I know it
        </button>
      )}
    </>
  );
};
