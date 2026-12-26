import React from 'react';
import { Finger, KEYBOARD, Key, getTouch } from '../typing';

export interface PressedKey {
  code: string;
  isRight: boolean;
}

/** The color of each finger. */
export const FINGERS: Record<Finger, string> = {
  pinky: 'bg-finger-pinky',
  ring: 'bg-finger-ring',
  middle: 'bg-finger-middle',
  'left-index': 'bg-finger-left',
  'right-index': 'bg-finger-right',
};

/** Shows the finger for each key, the keys to press and the key that was pressed. It cannot be tapped. */
export const Keyboard: React.FC<{ next: string[]; pressed?: PressedKey }> = ({ next, pressed }) => {
  const getLook = (key: Key) => {
    const { code } = key;
    if (pressed?.code === code) return pressed.isRight ? 'border-ok-ink bg-ok-ink text-surface' : 'border-danger bg-danger text-surface';
    const touch = getTouch(key);
    const color = touch ? `${FINGERS[touch.finger]} text-ink` : 'bg-line/60 text-muted';
    return `${color} ${next.includes(code) ? 'border-accent ring-2 ring-accent' : 'border-transparent'}`;
  };
  return (
    <div aria-hidden="true" className="flex select-none flex-col gap-1.5 low:gap-1">
      {KEYBOARD.map((row, i) => (
        <div key={i} className="flex justify-center gap-1.5">
          {row.map(key => {
            const { code, label, shifted, width = 1 } = key;
            const isLetter = code.startsWith('Key');
            const isWrong = pressed?.code === code && !pressed.isRight;
            return (
              <span
                key={code}
                style={code === 'Space' ? { width: '46%' } : { flex: `${width} 1 0` }}
                className={`relative grid h-11 min-w-0 low:h-9 place-items-center rounded-lg border-2 font-bold leading-none ${
                  isLetter ? 'text-[17px]' : 'text-[14px]'
                } ${getLook(key)}`}
              >
                {shifted ? (
                  <span className="grid justify-items-center gap-0.5 low:gap-0 low:text-[13px] low:leading-none">
                    <span>{shifted}</span>
                    <span>{label}</span>
                  </span>
                ) : isLetter ? (
                  label.toUpperCase()
                ) : (
                  label
                )}
                {/* The fingers find these two without looking */}
                {(code === 'KeyF' || code === 'KeyJ') && <span className="absolute bottom-1 h-0.5 w-3 rounded-full bg-current" />}
                {isWrong && <span className="absolute right-1 top-0.5 text-[13px]">✗</span>}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};
