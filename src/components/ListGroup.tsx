import React from 'react';
import { Icon } from './Icon';

interface ListGroupProps {
  name: string;
  /** "3 of 10 texts done" */
  count: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

/** Lists under a title that opens and closes them. */
export const ListGroup: React.FC<ListGroupProps> = ({ name, count, isOpen, onToggle, children }) => (
  <section className="rounded-2xl border-2 border-line bg-surface">
    <h2>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-2 text-left hover:bg-accent/10"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[18px] font-bold leading-tight">{name}</span>
          <span className="text-[15px] font-medium text-muted">{count}</span>
        </span>
        <span className={isOpen ? 'rotate-180' : ''}>
          <Icon name="down" />
        </span>
      </button>
    </h2>
    {isOpen && <div className="px-1 pb-2">{children}</div>}
  </section>
);
