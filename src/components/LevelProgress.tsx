import React, { useState } from 'react';
import { LevelChoice, STUDY_LEVELS } from '../levels';
import { countParts, sumParts, toPercent } from '../progress/level';
import { Icon } from './Icon';
import { ProgressLine } from './ProgressLine';

/** How much of each level is done since the beginning, and of its sections after a tap. */
export const LevelProgress: React.FC<{ level: LevelChoice }> = ({ level: chosen }) => {
  const [open, setOpen] = useState<LevelChoice | undefined>(chosen);
  return (
    <section>
      <h3 className="mb-2 text-[17px] font-bold">Your levels</h3>
      <ul className="divide-y-2 divide-line rounded-2xl border-2 border-line bg-surface">
        {STUDY_LEVELS.map(level => {
          const parts = countParts(level);
          const sum = sumParts(parts);
          const isOpen = level === open;
          return (
            <li key={level}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? undefined : level)}
                className="block w-full rounded-2xl px-4 py-3 text-left hover:bg-accent/10"
              >
                <span className="mb-2 flex items-center gap-2">
                  <b className="text-[18px] leading-tight">{level}</b>
                  <span className="min-w-0 flex-1 text-[15px] text-muted">
                    {sum.finished} of {sum.total} exercises
                  </span>
                  <b className="text-[18px] leading-tight">{toPercent(sum)}</b>
                  <span className={`text-muted ${isOpen ? 'rotate-180' : ''}`}>
                    <Icon name="down" size={18} />
                  </span>
                </span>
                <span aria-hidden="true">
                  <ProgressLine done={sum.done} total={sum.total} />
                </span>
              </button>
              {isOpen && (
                <ul className="px-4 pb-3">
                  {parts.map(part => (
                    <li key={part.title} className="flex justify-between gap-3 py-1 text-[16px]">
                      {part.title}
                      <span className="text-muted">
                        {part.finished} of {part.total}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[15px] text-muted">Each list has several exercises, such as Pairs, Listen and Write. The percentage also counts exercises that are partly done.</p>
    </section>
  );
};
