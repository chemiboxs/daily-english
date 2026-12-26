import React from 'react';
import { Topic } from '../types/grammar';

/** The place of "now" on the line, in per cent. */
const NOW = 67;

/** Dots are actions, and a wide bar is something in progress. */
export const GrammarTimeline: React.FC<{ line: NonNullable<Topic['explanation']['line']>; isSmall?: boolean }> = ({ line: { dots = [], span }, isSmall = false }) => (
  <div aria-hidden="true" className={`relative ${isSmall ? 'h-5' : 'mb-14 mt-6 h-9'}`}>
    <span className={`absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-full bg-edge ${isSmall ? 'h-0.5' : 'h-[3px]'}`} />
    {span && (
      <span
        style={{ left: `${span[0]}%`, width: `${span[1] - span[0]}%` }}
        className={`absolute top-1/2 -translate-y-1/2 rounded-full border-accent bg-finger-left ${isSmall ? 'h-2.5 border-2' : 'h-8 border-[3px]'}`}
      />
    )}
    {dots.map(place => (
      <span key={place} style={{ left: `${place}%` }} className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ${isSmall ? 'h-2.5 w-2.5' : 'h-5 w-5'}`} />
    ))}
    <span style={{ left: `${NOW}%` }} className={`absolute -translate-x-1/2 bg-ink ${isSmall ? 'inset-y-0 w-0.5' : '-inset-y-1.5 w-[3px]'}`} />
    {!isSmall && (
      <span className="absolute inset-x-0 top-full pt-2 text-[15px] font-semibold leading-none text-muted">
        past
        <span style={{ left: `${NOW}%` }} className="absolute -translate-x-1/2">now</span>
        <span className="absolute right-0">future</span>
      </span>
    )}
  </div>
);
