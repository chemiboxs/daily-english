import React, { useRef } from 'react';
import { useHeard, useShakeHint } from '../hooks/useShakeHint';

interface SentenceBuilderProps {
  /** The words in a wrong order. There may be some that are not needed. */
  words: string[];
  /** The order to reach. */
  sentence: string;
  /** Numbers of the words that were tapped, in order. */
  placed: number[];
  isAnswered: boolean;
  onRight: () => void;
  /** Gets the number of words at the beginning that are right. */
  onWrong: (rightWords: number) => void;
  /** A word was moved, so an old message is no longer true. */
  onChange: (placed: number[]) => void;
  /** The flags that read the sentence, if there are any. */
  flagsRef?: React.RefObject<HTMLSpanElement>;
}

const TILE = 'min-h-11 rounded-xl border-2 px-3 text-[18px] font-bold md:text-[20px]';

/** Tells how far the sentence is right, so that the learner does not have to start again. */
export const describeWrongOrder = (rightWords: number): string =>
  rightWords === 0
    ? 'Not quite. Start with a word that has a capital letter.'
    : `Not quite. The first ${rightWords === 1 ? 'word is' : `${rightWords} words are`} right.`;

/** Words to tap in the right order. A tap on a placed word puts it back. When the learner is stuck, the tile to tap shakes. */
export const SentenceBuilder: React.FC<SentenceBuilderProps> = ({
  words,
  sentence,
  placed,
  isAnswered,
  onRight,
  onWrong,
  onChange,
  flagsRef,
}) => {
  const sentenceRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  // The tile to tap next: the next right word, or a placed one that has to go back first
  const order = sentence.split(' ');
  const firstWrong = placed.findIndex((i, position) => words[i] !== order[position]);
  const nextWord = words.findIndex((word, i) => word === order[placed.length] && !placed.includes(i));
  const isHeard = useHeard([sentence], sentence);
  const flagsShaken = useRef<string>();
  useShakeHint(!isAnswered, placed, () => {
    // To hear the sentence is a smaller help than to see the next word, so it comes first
    if (flagsRef && !isHeard && flagsShaken.current !== sentence) {
      flagsShaken.current = sentence;
      return [flagsRef.current];
    }
    return [firstWrong === -1 ? wordsRef.current?.children[nextWord] : sentenceRef.current?.children[firstWrong]];
  });

  const place = (index: number) => {
    const next = [...placed, index];
    onChange(next);
    if (next.length < order.length) return;
    const wrongAt = next.findIndex((i, position) => words[i] !== order[position]);
    if (wrongAt === -1) onRight();
    else onWrong(wrongAt);
  };

  const shown = isAnswered ? sentence.split(' ') : placed.map(i => words[i]);

  return (
    <>
      <div className="grid rounded-2xl border-2 border-dashed border-edge p-2">
        {/* Keeps the height of the whole sentence from the start */}
        <div
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 flex min-h-24 flex-wrap content-start gap-2"
        >
          {words.map((word, i) => (
            <span key={i} className={TILE}>
              {word}
            </span>
          ))}
        </div>
        <div
          ref={sentenceRef}
          role="group"
          aria-label="Your sentence"
          className="col-start-1 row-start-1 flex flex-wrap content-start gap-2"
        >
          {shown.map((word, i) => (
            <button
              key={i}
              type="button"
              disabled={isAnswered}
              aria-label={isAnswered ? word : `Take back: ${word}`}
              onClick={() => onChange(placed.filter((_, position) => position !== i))}
              className={`${TILE} ${isAnswered ? 'border-ok-ink bg-ok text-ok-ink' : 'border-accent bg-accent/10'}`}
            >
              {word}
            </button>
          ))}
        </div>
      </div>
      <div ref={wordsRef} role="group" aria-label="Words" className="mt-3 flex min-h-[104px] flex-wrap content-start gap-2">
        {words.map((word, i) => (
          // The place of a used word stays empty, so the others do not move under the finger
          <button
            key={i}
            type="button"
            onClick={() => place(i)}
            className={`${TILE} border-edge bg-field hover:border-accent ${isAnswered || placed.includes(i) ? 'invisible' : ''}`}
          >
            {word}
          </button>
        ))}
      </div>
    </>
  );
};
