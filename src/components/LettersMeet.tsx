import React from 'react';
import { EntryContext } from '../context/EntryContext';
import { Letter } from '../types/vocabulary';
import { Button } from './Button';
import { SpeakButton } from './SpeakButton';

/** All letters of a list with their names. There are few of them, so they stand together to be compared. */
export const LettersMeet: React.FC<{ letters: Letter[]; onPractice: () => void }> = ({ letters, onPractice }) => (
  <>
    <ul className="mt-1 grid auto-rows-fr gap-2 md:grid-cols-2">
      {letters.map(({ id, english, ukrainian, tip, speech }) => (
        <li key={id} className="read-card px-4 py-2">
          <div className="flex items-center gap-3">
            <h2 className="w-[68px] shrink-0 text-[28px] font-bold leading-tight">
              {english} {english.toLowerCase()}
            </h2>
            <p lang="uk" className="min-w-0 flex-1 text-[19px] font-semibold">
              {ukrainian}
            </p>
            <EntryContext.Provider value={`letters:${id}`}>
              <SpeakButton text={speech} label={`Listen: ${english}`} className="-mr-1.5" />
            </EntryContext.Provider>
          </div>
          {tip && (
            <p lang="uk" className="pb-1 leading-snug text-muted">
              {tip}
            </p>
          )}
        </li>
      ))}
    </ul>
    <Button takesEnter className="mt-5" onClick={onPractice}>
      Next: Listen
    </Button>
  </>
);
