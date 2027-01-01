import React, { useState } from 'react';
import { dictionaries } from '../dictionaries';
import { getEntryState, learnAfterAll } from '../progress/exercises';
import { asksOnlyMet } from '../settings';

const TEXTS = { new: '', learning: 'You are learning it.', learned: 'You learned it.', known: 'You know it.' };

/** What the learner did with a found word. A new one can be chosen to learn right here. Groups are practiced as a whole and have no such choice. */
export const FoundState: React.FC<{ list: string; id: string; onChange: () => void }> = ({ list: name, id, onChange }) => {
  const list = dictionaries.find(dictionary => dictionary.name === name);
  const [isAdded, setIsAdded] = useState(false);
  if (!list || !asksOnlyMet(list.mode)) return null;
  const state = getEntryState(list, id);
  return (
    <p className="flex min-h-11 flex-wrap items-center gap-x-3 text-[15px]">
      <span role="status" className="font-semibold text-ink empty:hidden">
        {isAdded && state === 'learning' ? 'Added. The exercises of its list will ask it.' : TEXTS[state]}
      </span>
      {(state === 'new' || state === 'known') && (
        <button
          type="button"
          onClick={() => {
            learnAfterAll(list, id);
            setIsAdded(true);
            onChange();
          }}
          className="text-button -ml-3"
        >
          {state === 'new' ? 'Learn it' : 'Learn it after all'}
        </button>
      )}
    </p>
  );
};
