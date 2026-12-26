import React from 'react';
import { countOf } from '../sections';
import { Misses } from '../trickyKeys';
import { KEYBOARD, getTouch } from '../typing';
import { FINGERS } from './Keyboard';

const LETTERS = KEYBOARD.flat().filter(({ code }) => code.startsWith('Key'));

/** Letters in the colors of their fingers, each with its mistakes. */
export const TrickyKeys: React.FC<{ title: string; letters: string[]; misses: Misses }> = ({ title, letters, misses }) => (
  <div className="mt-5">
    <h3 className="text-[17px] font-bold">{title}</h3>
    <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
      {letters.map(letter => {
        const key = LETTERS.find(({ label }) => label === letter);
        const touch = key && getTouch(key);
        const count = misses[letter] ?? 0;
        return (
          <li key={letter} className="flex items-center gap-2.5">
            <span className={`grid h-11 w-11 place-items-center rounded-lg text-[17px] font-bold ${touch ? FINGERS[touch.finger] : ''}`}>
              {letter.toUpperCase()}
            </span>
            <span className="text-[16px] text-muted">{count === 0 ? 'no mistakes' : countOf(count, 'mistake')}</span>
          </li>
        );
      })}
    </ul>
  </div>
);
