import React, { useEffect, useRef } from 'react';
import { isFocusLost } from '../hooks/useQuietFocus';
import { useShakeHint } from '../hooks/useShakeHint';
import { useSound } from '../hooks/useSound';
import { recordWrong } from '../progress/history';
import { GameProgress, gameKey, orderWords, useSavedRound } from '../progress/savedRound';
import { Word } from '../types/vocabulary';
import { hasKeyboard } from '../typing';
import { isClearlyDifferent } from '../utils/answer';
import { shuffle } from '../utils/shuffle';
import { Button } from './Button';

const PAIRS = 5;

/** Words that cannot be taken for each other: no two with the same translation or answer. */
const pickPairs = (words: Word[]): Word[] => {
  const chosen: Word[] = [];
  for (const word of words) {
    if (chosen.every(other => isClearlyDifferent(other, word))) chosen.push(word);
    if (chosen.length === PAIRS) break;
  }
  return chosen;
};

const deal = (words: Word[]) => {
  const pairs = pickPairs(words).map(({ id, english, ukrainian }) => ({ id, english, ukrainian }));
  return { left: pairs, right: shuffle(pairs), done: [] as string[], english: '', ukrainian: '', isWrong: false };
};

/** Five words and their translations to put together. It is a game: nothing is marked as learned. */
export const PairsGame: React.FC<{ name: string; mode: 'words' | 'phrases'; words: Word[]; nextStep?: React.ReactNode } & GameProgress> = ({
  name,
  mode,
  words,
  nextStep,
  markDone,
  ...progress
}) => {
  const dealNext = (last: string[] = []) => deal(orderWords(words, progress, last));
  const [round, setRound] = useSavedRound(gameKey('pairs', name), words, dealNext);
  const play = useSound();
  const { done, english, ukrainian, isWrong } = round;
  // A word can be marked with "I know it" in the word list, and then it is not asked any more
  const isAsked = ({ id }: { id: string }) => done.includes(id) || !progress.metIds || progress.metIds.includes(id);
  const [left, right] = [round.left.filter(isAsked), round.right.filter(isAsked)];
  const isFinished = done.length === left.length;

  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  useShakeHint(!isFinished, round, () => {
    // The card that goes with the chosen one. Without a choice, or after a wrong pair, any card on the left
    const [open] = shuffle(left.filter(({ id }) => !done.includes(id)));
    if (isWrong || (!english && !ukrainian)) return [leftRef.current?.children[left.indexOf(open)]];
    return [
      english
        ? rightRef.current?.children[right.findIndex(({ id }) => id === english)]
        : leftRef.current?.children[left.findIndex(({ id }) => id === ukrainian)],
    ];
  });

  // A found pair is switched off, and the focus would go to the top of the page
  const step = `${left.map(({ id }) => id)} ${done.length}`;
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    if (hasKeyboard() && isFocusLost()) leftRef.current?.querySelector<HTMLElement>('button:enabled')?.focus({ preventScroll: true });
  }, [step]);

  const pick = (change: { english?: string; ukrainian?: string }) => {
    const chosen = { english: isWrong ? '' : english, ukrainian: isWrong ? '' : ukrainian, ...change };
    const isPair = chosen.english !== '' && chosen.english === chosen.ukrainian;
    const isMiss = !isPair && chosen.english !== '' && chosen.ukrainian !== '';
    if (isMiss) recordWrong(`${mode}:${chosen.english}`);
    if (isPair) markDone(chosen.english);
    if (isPair || isMiss) play(isPair ? 'right' : 'wrong');
    setRound({
      ...round,
      ...(isPair ? { english: '', ukrainian: '', done: [...done, chosen.english] } : chosen),
      isWrong: isMiss,
    });
  };

  const renderCard = (word: (typeof left)[number], side: 'english' | 'ukrainian') => {
    const isDone = done.includes(word.id);
    const isPicked = round[side] === word.id;
    return (
      <button
        key={word.id}
        type="button"
        lang={side === 'ukrainian' ? 'uk' : undefined}
        aria-pressed={isPicked}
        disabled={isDone}
        // A second click takes the choice back. After a wrong pair, a click starts a new choice
        onClick={() => pick({ [side]: isPicked && !isWrong ? '' : word.id })}
        className={`min-h-14 w-full break-words rounded-2xl border-2 px-3 py-1.5 text-[17px] font-bold leading-tight ${
          isDone
            ? 'border-ok-ink bg-ok text-ok-ink'
            : isPicked
              ? isWrong
                ? 'border-warn-ink bg-warn text-warn-ink'
                : 'border-accent bg-accent/15 text-ink'
              : 'border-edge bg-field text-ink hover:border-accent'
        }`}
      >
        {word[side]}
      </button>
    );
  };

  return (
    <>
      <h2 className="mb-3 mt-4 text-[19px] font-bold">Find the pairs</h2>
      {/* One grid for both sides, so that all cards are as high as the longest translation */}
      <div className="grid grid-flow-col grid-cols-2 gap-2.5" style={{ gridTemplateRows: `repeat(${left.length}, 1fr)` }}>
        <div ref={leftRef} className="contents">{left.map(word => renderCard(word, 'english'))}</div>
        <div ref={rightRef} className="contents">{right.map(word => renderCard(word, 'ukrainian'))}</div>
      </div>
      <p role="status" className="min-h-[52px] pt-2.5 font-semibold">
        {isFinished && <span className="text-ok-ink">All pairs found.</span>}
        {isWrong && <span className="text-warn-ink">Not a pair. Try again.</span>}
      </p>
      <div className="flex min-h-12 flex-wrap gap-2.5">
        {isFinished && nextStep}
        {isFinished && (
          <Button variant={nextStep ? 'outline' : 'primary'} takesEnter={!nextStep} onClick={() => setRound(dealNext(left.map(({ id }) => id)))}>
            {nextStep ? 'Again' : 'More pairs'}
          </Button>
        )}
      </div>
    </>
  );
};
