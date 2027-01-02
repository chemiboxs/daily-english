import React from 'react';
import { Icon } from './Icon';
import { ProgressLine } from './ProgressLine';

interface ProgressRowProps {
  title: string;
  /** A second line under the title. */
  note?: string;
  done: number;
  total: number;
  /** "3 of 10 done" */
  unit?: string;
  isCurrent?: boolean;
  onOpen: () => void;
}

/** A list or a topic to choose, with how much of it is done. */
export const ProgressRow: React.FC<ProgressRowProps> = ({ title, note, done, total, unit = 'done', isCurrent = false, onOpen }) => (
  <button
    type="button"
    aria-current={isCurrent || undefined}
    onClick={onOpen}
    className={`flex min-h-12 w-full items-center gap-3 rounded-[10px] px-3 py-1.5 text-left text-[17px] leading-snug hover:bg-accent/10 ${
      isCurrent ? 'bg-accent/10 font-bold' : ''
    }`}
  >
    <span className="min-w-0 flex-1">
      {title}
      {note && <span className="block text-[15px] font-medium text-muted">{note}</span>}
    </span>
    <span className="flex w-[116px] shrink-0 flex-col items-end gap-1 text-[15px] font-medium text-muted">
      <span className="flex items-center gap-1">
        {done === total && (
          <span className="text-ok-ink">
            <Icon name="check" size={18} />
          </span>
        )}
        {done} of {total} {unit}
      </span>
      <ProgressLine done={done} total={total} />
    </span>
  </button>
);
