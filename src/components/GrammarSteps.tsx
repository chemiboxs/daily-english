import React from 'react';
import { GRAMMAR_LEVELS } from '../grammar';
import { Icon } from './Icon';

/** "1. Easy", "2. Medium", "3. Hard" above an exercise. */
export const GrammarSteps: React.FC<{ value: number; isDone: (level: number) => boolean; onOpen: (level: number) => void }> = ({ value, isDone, onOpen }) => (
  <div role="group" aria-label="Step" className="mb-4 flex gap-1 typing:hidden">
    {GRAMMAR_LEVELS.map((name, i) => (
      <button
        key={name}
        type="button"
        aria-pressed={i === value}
        onClick={() => onOpen(i)}
        className={`flex min-h-11 items-center gap-1 border-b-[3px] px-2.5 text-[16px] font-bold ${
          i === value ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
        }`}
      >
        {i + 1}. {name}
        {isDone(i) && (
          <span className="text-ok-ink">
            <Icon name="check" size={18} />
            <span className="sr-only">done</span>
          </span>
        )}
      </button>
    ))}
  </div>
);
