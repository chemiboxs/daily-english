import React, { useEffect, useRef, useState } from 'react';
import { Run, describeTouch, getAccuracy, getKeysFor, getSpeed, toPlain, toWords } from '../typing';
import { Keyboard, PressedKey } from './Keyboard';

/** How long a key keeps its color. A wrong one needs a longer look. */
const RIGHT_MS = 200;
const WRONG_MS = 900;

const Stat: React.FC<{ label: string; value?: number | string }> = ({ label, value = '–' }) => (
  <div className="flex flex-col-reverse">
    <dt className="text-[14px] leading-tight text-muted">{label}</dt>
    <dd className="text-[22px] font-bold leading-tight tabular-nums">{value}</dd>
  </div>
);

export const TypingStats: React.FC<{ run: Run }> = ({ run }) => {
  const speed = getSpeed(run);
  const accuracy = getAccuracy(run);
  return (
    <dl className="mt-4 grid grid-cols-4 gap-3 low:mt-2">
      <Stat label="characters typed" value={run.typed} />
      <Stat label="characters a minute" value={speed} />
      <Stat label="words a minute" value={speed && toWords(speed)} />
      <Stat label="accuracy" value={accuracy === undefined ? undefined : `${accuracy}%`} />
    </dl>
  );
};

interface TypingFieldProps {
  /** The sentence or the line to type. */
  piece: string;
  run: Run;
  onKey: (isRight: boolean) => void;
  /** Room for the longest piece, so that the keyboard does not move. */
  isLong?: boolean;
}

/** The text to type, the finger for the next key and the keyboard. */
export const TypingField: React.FC<TypingFieldProps> = ({ piece, run, onKey, isLong = false }) => {
  const [pressed, setPressed] = useState<PressedKey>();
  const [notice, setNotice] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const area = useRef<HTMLDivElement>(null);

  useEffect(() => area.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!pressed) return;
    const timer = setTimeout(() => setPressed(undefined), pressed.isRight ? RIGHT_MS : WRONG_MS);
    return () => clearTimeout(timer);
  }, [pressed]);

  const char = piece[run.position] ?? '';
  const keys = isFocused ? getKeysFor(char) : [];

  const handleKey = (event: React.KeyboardEvent) => {
    const { key, code } = event;
    if (key === 'Dead' && !event.altKey) {
      event.preventDefault();
      return setNotice('This keyboard layout waits after the key. Choose the plain “U.S.” layout.');
    }
    // Shift, Tab, arrows and shortcuts type nothing
    if (key.length !== 1 || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (event.repeat) return;
    const isRight = key === char || toPlain(key) === toPlain(char);
    if (!isRight) {
      if (/\p{Script=Cyrillic}/u.test(key)) return setNotice('Switch the keyboard to English.');
      if (event.getModifierState('CapsLock') && key.toLowerCase() === char.toLowerCase()) return setNotice('Caps Lock is on. Turn it off.');
      // The next sentence is there already, but after a full stop the hand types a space
      if (key === ' ' && run.position === 0) return;
    }
    setNotice('');
    setPressed({ code, isRight });
    onKey(isRight);
  };

  return (
    <>
      <div
        ref={area}
        tabIndex={0}
        role="application"
        aria-label={`Type: ${piece}`}
        onKeyDown={handleKey}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        className="mt-4 cursor-text rounded-2xl border-2 border-line bg-field px-5 py-4 outline-none focus:border-accent low:mt-2 low:py-2.5"
      >
        <p className={`whitespace-pre-wrap text-[23px] leading-[34px] low:leading-[30px] ${isLong ? 'min-h-[136px] low:min-h-[120px]' : 'min-h-[68px] low:min-h-[60px]'}`}>
          {[...piece].map((letter, i) => {
            const isSlip = run.slips.includes(i);
            const look =
              i === run.position
                ? `rounded ${isSlip ? 'bg-danger text-surface' : 'bg-accent text-on-accent'}`
                : i < run.position
                  ? isSlip
                    ? 'text-danger underline decoration-2 underline-offset-4'
                    : 'text-ok-ink'
                  : '';
            return (
              <span key={i} className={look}>
                {letter}
              </span>
            );
          })}
        </p>
      </div>
      <div className="my-2.5 min-h-6 low:my-1 text-center text-[16px] font-semibold">
        <p role="status" className="text-warn-ink">
          {notice || (!isFocused && 'Click the text to type.')}
        </p>
        {!notice && <p aria-hidden="true">{describeTouch(keys)}</p>}
      </div>
      <Keyboard next={keys} pressed={pressed} />
    </>
  );
};
