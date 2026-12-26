import React from 'react';
import { Accent } from '../utils/recordings';

const STARS = [6, 14, 22].flatMap(x => [5, 11.5, 18].map(y => ({ x, y })));

/** A pale flag. Its colors are in src/index.css, because the dark theme needs lighter ones. */
export const Flag: React.FC<{ accent: Accent; className?: string }> = ({ accent, className = '' }) => (
  <svg
    viewBox="0 0 60 40"
    aria-hidden="true"
    className={`shrink-0 rounded opacity-45 outline outline-1 outline-edge ${className}`}
  >
    {accent === 'us' ? (
      <>
        <path fill="var(--flag-white)" d="M0 0h60v40H0z" />
        <path stroke="var(--flag-us-red)" strokeWidth="5.72" d="M0 2.86h60M0 14.29h60M0 25.71h60M0 37.14h60" />
        <path fill="var(--flag-us-blue)" d="M0 0h28v22.9H0z" />
        {STARS.map(({ x, y }) => (
          <circle key={`${x} ${y}`} cx={x} cy={y} r="1.9" fill="var(--flag-white)" />
        ))}
      </>
    ) : (
      <>
        <path fill="var(--flag-uk-blue)" d="M0 0h60v40H0z" />
        <path stroke="var(--flag-white)" strokeWidth="8" d="M0 0l60 40M60 0L0 40" />
        <path stroke="var(--flag-uk-red)" strokeWidth="3" d="M0 0l60 40M60 0L0 40" />
        <path stroke="var(--flag-white)" strokeWidth="13" d="M30 0v40M0 20h60" />
        <path stroke="var(--flag-uk-red)" strokeWidth="8" d="M30 0v40M0 20h60" />
      </>
    )}
  </svg>
);
