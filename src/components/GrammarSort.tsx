import React, { useState } from 'react';
import { fillGaps } from '../grammar';
import { useSound } from '../hooks/useSound';
import { SortLevel } from '../types/grammar';
import { Baskets } from './Baskets';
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
      <Baskets
        names={baskets}
        wrong={wrong}
        isDone={!item}
        onDrop={drop}
        columns="grid-cols-2"
        nameClass="px-1 text-[17px] leading-tight md:text-[19px]"
        listClass="gap-1.5 text-[16px]"
      >
        {basket => done.map(i => items[i].basket === basket && <span key={i}>{fillGaps(items[i].text, [baskets[basket]])}</span>)}
      </Baskets>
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
