import { getSectionGroups } from './sections';
import { ShadowText } from './types/vocabulary';

export interface TypingText {
  title: string;
  /** The title of the book. */
  book: string;
  text: ShadowText;
}

/** The texts of Shadowing, in the same order. */
export const TYPING_TEXTS: TypingText[] = getSectionGroups('shadowing').flatMap(({ name, dictionaries }) =>
  dictionaries.flatMap(list => (list.mode === 'shadowing' ? list.items.map(text => ({ title: list.title, book: name, text })) : []))
);
export const TYPING_IDS = TYPING_TEXTS.map(({ text }) => text.id);

/** Phones and tablets have no keys to learn, so Typing is offered only where a mouse or a touchpad is the main pointer. */
export const hasKeyboard = (): boolean => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Books have curly quotes and long dashes, which no key types. */
const PLAIN: Record<string, string> = { '’': "'", '‘': "'", '“': '"', '”': '"', '—': '-', '–': '-' };
export const toPlain = (char: string): string => PLAIN[char] ?? char;

export interface Key {
  /** `KeyboardEvent.code`: the place of the key, whatever the layout is. */
  code: string;
  label: string;
  /** What it types together with Shift, if that is not just the capital letter. */
  shifted?: string;
  /** Compared with a letter key. */
  width?: number;
}

const toKeys = (chars: string, codes: string[], shifted: string): Key[] =>
  codes.map((code, i) => ({ code, label: chars[i], shifted: shifted[i] }));
const toLetters = (letters: string): Key[] => [...letters].map(letter => ({ code: `Key${letter.toUpperCase()}`, label: letter }));

/** The American keyboard. */
export const KEYBOARD: Key[][] = [
  [
    ...toKeys('`1234567890-=', ['Backquote', ...[...'1234567890'].map(digit => `Digit${digit}`), 'Minus', 'Equal'], '~!@#$%^&*()_+'),
    { code: 'Backspace', label: '⌫', width: 2 },
  ],
  [
    { code: 'Tab', label: 'Tab', width: 1.5 },
    ...toLetters('qwertyuiop'),
    ...toKeys('[]', ['BracketLeft', 'BracketRight'], '{}'),
    { code: 'Backslash', label: '\\', shifted: '|', width: 1.5 },
  ],
  [
    { code: 'CapsLock', label: 'Caps', width: 1.75 },
    ...toLetters('asdfghjkl'),
    ...toKeys(";'", ['Semicolon', 'Quote'], ':"'),
    { code: 'Enter', label: 'Enter', width: 2.25 },
  ],
  [
    { code: 'ShiftLeft', label: 'Shift', width: 2.25 },
    ...toLetters('zxcvbnm'),
    ...toKeys(',./', ['Comma', 'Period', 'Slash'], '<>?'),
    { code: 'ShiftRight', label: 'Shift', width: 2.75 },
  ],
  [{ code: 'Space', label: 'Space', width: 7 }],
];

export type Finger = 'pinky' | 'ring' | 'middle' | 'left-index' | 'right-index';

interface Touch {
  hand: 'Left' | 'Right';
  finger: Finger;
}

const HANDS: [Touch['hand'], Finger, string][] = [
  ['Left', 'pinky', '`1qaz'],
  ['Left', 'ring', '2wsx'],
  ['Left', 'middle', '3edc'],
  ['Left', 'left-index', '45rtfgvb'],
  ['Right', 'right-index', '67yuhjnm'],
  ['Right', 'middle', '8ik,'],
  ['Right', 'ring', '9ol.'],
  ['Right', 'pinky', "0-=p[]\\;'/"],
];
const TOUCHES = new Map(HANDS.flatMap(([hand, finger, labels]) => [...labels].map(label => [label, { hand, finger }] as const)));

/** The finger for a key. Undefined for Space and the keys that type nothing. */
export const getTouch = ({ label }: Key): Touch | undefined => TOUCHES.get(label);

/** The keys to press for this character: one, or one with Shift. */
export const getKeysFor = (char: string): string[] => {
  const plain = toPlain(char);
  if (plain === ' ') return ['Space'];
  for (const key of KEYBOARD.flat()) {
    const { code, label, shifted } = key;
    if (label === plain) return [code];
    if (shifted === plain || (code.startsWith('Key') && label.toUpperCase() === plain)) {
      // The other hand holds Shift
      return [code, getTouch(key)?.hand === 'Left' ? 'ShiftRight' : 'ShiftLeft'];
    }
  }
  return [];
};

/** "Left hand, ring finger", "Right hand, index finger + left Shift" */
export const describeTouch = (codes: string[]): string => {
  if (codes[0] === 'Space') return 'Thumb';
  const key = KEYBOARD.flat().find(({ code }) => code === codes[0]);
  const touch = key && getTouch(key);
  if (!touch) return '';
  const finger = touch.finger === 'pinky' ? 'little' : touch.finger.replace(/^.*-/, '');
  const shift = codes[1] ? ` + ${codes[1] === 'ShiftLeft' ? 'left' : 'right'} Shift` : '';
  return `${touch.hand} hand, ${finger} finger${shift}`;
};

/** The clock stops when no key is pressed for so long. */
const LONGEST_PAUSE = 5_000;
/** Fewer characters say nothing about the speed. */
const MIN_TYPED = 10;

export interface Run {
  piece: number;
  /** The character to type in this piece. */
  position: number;
  /** Right characters in the whole text. */
  typed: number;
  /** Characters of the whole text that were not right at once. */
  mistakes: number;
  /** Which letters those were: { b: 6 }. */
  missed: Record<string, number>;
  /** Characters of this piece that were not right at once. */
  slips: number[];
  /** Milliseconds since the first key, without pauses. */
  time: number;
  lastKeyAt?: number;
}

export const NEW_RUN: Run = { piece: 0, position: 0, typed: 0, mistakes: 0, missed: {}, slips: [], time: 0 };

/** The text goes on only after the right key. */
export const pressKey = (run: Run, pieces: string[], isRight: boolean, now: number): Run => {
  const time = run.time + (run.lastKeyAt === undefined ? 0 : Math.min(now - run.lastKeyAt, LONGEST_PAUSE));
  const next = { ...run, time, lastKeyAt: now };
  if (!isRight) {
    // One mistake for a character, however many wrong keys follow: the hand often types on before the eye sees it
    if (run.slips.includes(run.position)) return next;
    const letter = pieces[run.piece][run.position].toLowerCase();
    const missed = /[a-z]/.test(letter) ? { ...run.missed, [letter]: (run.missed[letter] ?? 0) + 1 } : run.missed;
    return { ...next, mistakes: run.mistakes + 1, missed, slips: [...run.slips, run.position] };
  }
  const typed = run.typed + 1;
  return run.position + 1 < pieces[run.piece].length
    ? { ...next, typed, position: run.position + 1 }
    : { ...next, typed, piece: run.piece + 1, position: 0, slips: [] };
};

/** Characters per minute. The clock starts with the first one, so that one took no time. */
export const getSpeed = ({ typed, time }: Run): number | undefined =>
  typed < MIN_TYPED || time === 0 ? undefined : Math.round(((typed - 1) * 60_000) / time);

/** How many characters were right at once, in per cent. 100 only without a single mistake. */
export const getAccuracy = ({ typed, mistakes, slips, position }: Run): number | undefined => {
  // The one that waits for the right key counts too
  const begun = typed + (slips.includes(position) ? 1 : 0);
  return begun === 0 ? undefined : Math.floor((100 * (begun - mistakes)) / begun);
};

/** A "word" is five characters, as in every typing test. */
export const toWords = (speed: number): number => Math.round(speed / 5);
