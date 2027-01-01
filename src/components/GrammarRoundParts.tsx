import React from 'react';
import { LookupWords } from './LookupWords';
import { ProgressLine } from './ProgressLine';

const MAX_RULES = 3;

/** At the end of a round: the rules that were missed. */
export const MissedRules: React.FC<{ rules: string[] }> = ({ rules }) => {
  const shown = [...new Set(rules)].slice(0, MAX_RULES);
  if (shown.length === 0) return null;
  return (
    <div className="read-card mb-6 px-4 py-3">
      <h3 className="font-bold">Look at this again</h3>
      <ul className="mt-1 flex flex-col gap-1">
        {shown.map(rule => (
          <li key={rule}>
            <LookupWords text={rule} />
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Above the question: how much of the round is done. */
export const RoundProgress: React.FC<{ done: number; total: number }> = ({ done, total }) => (
  <div className="mb-5">
    <p className="mb-1.5 text-[15px] font-semibold text-muted">
      {done} of {total} done
    </p>
    <ProgressLine done={done} total={total} />
  </div>
);
