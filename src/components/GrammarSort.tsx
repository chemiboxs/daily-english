import React, { useState } from 'react';
import { fillGaps } from '../grammar';
import { useSound } from '../hooks/useSound';
import { SortLevel } from '../types/grammar';
import { Button } from './Button';
import { Feedback, TITLE } from './GrammarTaskParts';

/** Two baskets. A wrong one explains why, and the item stays until it is in the right one. */
export const SortGame: React.FC<{ level: SortLevel; queue: number[]; done: number[]; onMiss: () => void; onRight: () => void; onFinish: () => void }> = ({
  level: { title, baskets, hints, items },
  queue,
  done,
  onMiss,
  onRight,
  onFinish,
}) => {
  const [wrong, setWrong] = useState(-1);
  const play = useSound();
  const item = queue.length > 0 ? items[queue[0]] : undefined;
  const drop = (basket: number) => {
    if (!item) return;
    const isRight = item.basket === basket;
    play(isRight ? 'right' : 'wrong');
    setWrong(isRight ? -1 : basket);
    if (isRight) onRight();
    else onMiss();
  };
  return (
    <>
      <h2 className={TITLE}>{title}</h2>
      <p aria-live="polite" className="flex min-h-[80px] items-center text-[24px] font-bold leading-tight md:text-[28px]">
        {item ? item.text.replace('_', '…') : <span className="text-ok-ink">All sorted.</span>}
      </p>
      <div className="grid grid-cols-2 grid-rows-[auto_1fr] gap-2.5">
        {baskets.map((name, basket) => (
          <button
            key={name}
            type="button"
            disabled={!item}
            aria-label={name}
            onClick={() => drop(basket)}
            className={`row-span-2 grid min-w-0 gap-y-0 rounded-2xl border-2 p-1.5 [grid-template-rows:subgrid] ${
              wrong === basket ? 'border-warn-ink bg-warn text-warn-ink' : 'border-edge bg-field text-ink enabled:hover:border-accent'
            }`}
          >
            <span className="grid min-h-12 w-full place-items-center px-1 text-[17px] font-bold leading-tight md:text-[19px]">{name}</span>
            <span className="flex min-h-[132px] w-full flex-col gap-1.5 rounded-xl bg-accent/10 px-2 py-2 text-left text-[16px] leading-snug text-ink">
              {done.map(i => items[i].basket === basket && <span key={i}>{fillGaps(items[i].text, [name])}</span>)}
            </span>
          </button>
        ))}
      </div>
      <Feedback message={wrong >= 0 ? 'Not this one.' : ''} rule={wrong >= 0 ? hints[1 - wrong] : ''} />
      <div className="h-12">
        {!item && (
          <Button autoFocus onClick={onFinish}>
            Next
          </Button>
        )}
      </div>
    </>
  );
};
