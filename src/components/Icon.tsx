import React from 'react';

const PATHS = {
  speaker: 'M11 5 6.5 9H3v6h3.5L11 19V5zM15 9.2a4 4 0 0 1 0 5.6M17.8 6.5a8 8 0 0 1 0 11',
  stop: 'M7 7h10v10H7z',
  close: 'M6 6l12 12M18 6 6 18',
  down: 'M6 9l6 6 6-6',
  previous: 'M15 6l-6 6 6 6',
  next: 'M9 6l6 6-6 6',
  review: 'M20 11a8 8 0 0 0-14.3-4L4 9M4 4.5V9h4.5M4 13a8 8 0 0 0 14.3 4l1.7-2M20 19.5V15h-4.5',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  back: 'M20 12H4.5M11 5.5 4.5 12l6.5 6.5',
  search: 'M16.5 16.5 21 21M18.5 11a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z',
  check: 'M5 12.500l4.5 4.500L19 7.5',
  words: 'M12 6.500C10 5 7 4.5 4 5v13.500c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20',
  phrases: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.500v8A1.5 1.5 0 0 1 19 16h-7l-4.5 4v-4H5a1.5 1.5 0 0 1-1.5-1.500v-8A1.5 1.5 0 0 1 5 5z',
  phrasal: 'M12 5v14M5 12h14',
  idioms: 'M9.500 18h5M10.500 21h3M9 15c0-1.500-3-3-3-6.500a6 6 0 0 1 12 0c0 3.500-3 5-3 6.500z',
  prepositions: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM14.3 10a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0z',
  verbs: 'M4 7h11M12 4l3 3-3 3M20 17H9M12 14l-3 3 3 3',
  grammar: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  mixups: 'M4 7h3.500l9 10H20M4 17h3.500l2.5-2.800M14 9.8 16.5 7H20M17.5 4.5 20 7l-2.5 2.500M17.5 14.5 20 17l-2.5 2.5',
  alphabet: 'M3 18 7.500 6 12 18M4.6 14h5.800M20.500 10.500V18M20.500 14.200a3 3.700 0 1 1-6 0 3 3.700 0 0 1 6 0z',
  shadowing: 'M4 9.500v5M8 6.500v11M12 9v6M16 5v14M20 9.500v5',
  typing: 'M4.500 6.500h15A1.500 1.500 0 0 1 21 8v8a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 16V8a1.500 1.500 0 0 1 1.500-1.500zM7 10h.01M10.300 10h.01M13.700 10h.01M17 10h.01M8 14h8',
  play: 'M8 5.500v13l10.500-6.500z',
  pause: 'M8.500 6v12M15.500 6v12',
  week: 'M5 20v-7M12 20V5M19 20v-10',
  settings: 'M4 7h9.4M18.6 7H20M4 17h1.4M10.6 17H20M18.6 7a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0zM10.6 17a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0z',
};

export const Icon: React.FC<{ name: keyof typeof PATHS; size?: number }> = ({ name, size = 22 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={name === 'stop' || name === 'play' ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="shrink-0"
  >
    <path d={PATHS[name]} />
  </svg>
);
