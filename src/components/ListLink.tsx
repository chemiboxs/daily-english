import React from 'react';
import { Dictionary } from '../dictionaries';
import { countRounds, countStates } from '../progress/exercises';
import { Icon } from './Icon';
import { ProgressLine } from './ProgressLine';

interface ListLinkProps {
  dictionary: Dictionary;
  /** Where the list belongs, if it does not stand under that name. */
  place?: string;
  isCurrent?: boolean;
  onOpen: () => void;
}

/** A list to choose, with how much of it is learned or known. */
export const ListLink: React.FC<ListLinkProps> = ({ dictionary, place, isCurrent = false, onOpen }) => {
  const { learned, known } = countStates(dictionary);
  const isRounds = dictionary.mode === 'shadowing';
  // A text has three rounds instead of words
  const { done, total } = isRounds ? countRounds(dictionary) : { done: learned + known, total: dictionary.ids.length };
  return (
    <button
      type="button"
      aria-current={isCurrent || undefined}
      onClick={onOpen}
      className={`flex min-h-12 w-full items-center gap-3 rounded-[10px] px-3 py-1.5 text-left text-[17px] leading-snug hover:bg-accent/10 ${
        isCurrent ? 'bg-accent/10 font-bold' : ''
      }`}
    >
      <span className="min-w-0 flex-1">
        {dictionary.title}
        {place && <span className="block text-[15px] font-medium text-muted">{place}</span>}
      </span>
      <span className="flex w-[116px] shrink-0 flex-col items-end gap-1 text-[15px] font-medium text-muted">
        <span className="flex items-center gap-1">
          {done === total && (
            <span className="text-ok-ink">
              <Icon name="check" size={18} />
            </span>
          )}
          {done} of {total} {isRounds ? 'rounds' : 'done'}
        </span>
        <ProgressLine done={done} total={total} />
      </span>
    </button>
  );
};
