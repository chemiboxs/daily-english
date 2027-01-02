import React, { useState } from 'react';
import { useSound } from '../hooks/useSound';
import { BasketItem, getBasketItems } from '../games';
import { recordWrong } from '../progress/history';
import { GameProgress, gameKey, useSavedRound } from '../progress/savedRound';
import { PrepositionGroup } from '../types/vocabulary';
import { shuffle } from '../utils/shuffle';
import { Baskets } from './Baskets';
import { Button } from './Button';

/** Only prepositions with short phrases can be sorted: any of them fits "… the door". */
export const canSort = (groups: PrepositionGroup[]): boolean => groups.some(({ words }) => words[0].short);

const MAX_ITEMS = 9;

const createItems = (group: PrepositionGroup, doneIds: string[]): BasketItem[] =>
  shuffle(
    shuffle(getBasketItems(group))
      .sort((a, b) => Number(doneIds.includes(a.id)) - Number(doneIds.includes(b.id)))
      .slice(0, MAX_ITEMS)
  );

/** Phrases to put into the basket of their preposition. It is a game: nothing is marked as learned. */
export const BasketsGame: React.FC<{ name: string; groups: PrepositionGroup[]; knownIds: string[] } & GameProgress> = ({
  name,
  groups,
  knownIds,
  doneIds,
  markDone,
}) => {
  // What the learner knows is not asked
  const sortable = groups.filter(({ id, words }) => words[0].short && !knownIds.includes(id));
  const start = (group: PrepositionGroup | undefined) => ({ groupId: group?.id, items: group ? createItems(group, doneIds) : [], position: 0 });
  const [stored, setRound] = useSavedRound(gameKey('baskets', name), ['by group', groups], () => start(sortable[0]));
  let round = stored;
  const index = Math.max(0, sortable.findIndex(({ id }) => id === stored.groupId));
  const group = sortable[index] as PrepositionGroup | undefined;
  if (group?.id !== stored.groupId) {
    round = start(group);
    setRound(round);
  }
  const { position } = round;
  const [wrong, setWrong] = useState('');
  const play = useSound();

  if (!group) return <p className="mt-4 text-[19px] text-muted">You know all the groups that can be sorted.</p>;

  const { id: groupId, words, tip } = group;
  const item = round.items[position] as BasketItem | undefined;

  const drop = (english: string) => {
    if (!item) return;
    const isRight = english === item.english;
    play(isRight ? 'right' : 'wrong');
    setWrong(isRight ? '' : english);
    if (!isRight) return recordWrong(`prepositions:${groupId}`, true);
    markDone(item.id);
    setRound({ ...round, position: position + 1 });
  };

  const next = () => setRound(start(sortable[(index + 1) % sortable.length]));

  return (
    <>
      <h2 className="mt-4 text-[19px] font-bold">Which basket does it go in?</h2>
      <p className="text-[15px] font-medium text-muted">You can play before you learn the groups.</p>
      <p aria-live="polite" className="flex min-h-[72px] items-center text-[28px] font-bold leading-tight">
        {item ? item.text.replace('_', '…') : <span className="text-ok-ink">All sorted.</span>}
      </p>
      <Baskets
        names={words.map(({ english }) => english)}
        wrong={words.findIndex(({ english }) => english === wrong)}
        isDone={!item}
        onDrop={basket => drop(words[basket].english)}
        columns={words.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}
        nameClass="text-[19px]"
        listClass="gap-1"
      >
        {basket =>
          round.items
            .slice(0, position)
            .map(done => done.english === words[basket].english && <span key={done.text}>{done.text.replace('_', done.english)}</span>)
        }
      </Baskets>
      <p role="status" className="min-h-[60px] pt-2.5 font-semibold leading-snug">
        {wrong && (
          <>
            <span className="text-warn-ink">Not this one. </span>
            <span lang="uk" className="font-medium">
              {tip}
            </span>
          </>
        )}
      </p>
      <div className="h-12">{!item && <Button takesEnter onClick={next}>{sortable.length > 1 ? 'More baskets' : 'Again'}</Button>}</div>
    </>
  );
};
