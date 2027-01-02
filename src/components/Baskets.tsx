import React from 'react';

interface BasketsProps {
  names: readonly string[];
  /** The basket that was wrong, or -1. */
  wrong: number;
  isDone: boolean;
  onDrop: (basket: number) => void;
  /** What lies in a basket. */
  children: (basket: number) => React.ReactNode;
  columns: string;
  nameClass?: string;
  listClass?: string;
}

/** Baskets to tap. Their names stand on one line, also if one takes two. */
export const Baskets: React.FC<BasketsProps> = ({ names, wrong, isDone, onDrop, children, columns, nameClass = '', listClass = '' }) => (
  <div className={`grid grid-rows-[auto_1fr] gap-2.5 ${columns}`}>
    {names.map((name, basket) => (
      <button
        key={name}
        type="button"
        disabled={isDone}
        aria-label={name}
        onClick={() => onDrop(basket)}
        className={`row-span-2 grid min-w-0 gap-y-0 rounded-2xl border-2 p-1.5 [grid-template-rows:subgrid] ${
          wrong === basket ? 'border-warn-ink bg-warn text-warn-ink' : 'border-edge bg-field text-ink enabled:hover:border-accent'
        }`}
      >
        <span className={`grid min-h-12 w-full place-items-center font-bold ${nameClass}`}>{name}</span>
        <span className={`flex min-h-[132px] w-full flex-col rounded-xl bg-accent/10 px-2 py-2 text-left leading-snug text-ink ${listClass}`}>{children(basket)}</span>
      </button>
    ))}
  </div>
);
