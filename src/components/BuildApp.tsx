import React, { useContext, useEffect, useRef } from 'react';
import { EntryContext } from '../context/EntryContext';
import { findBuildSentences } from '../games';
import { useSound } from '../hooks/useSound';
import { recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { useSavedTask } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { Word } from '../types/vocabulary';
import { shuffle } from '../utils/shuffle';
import { scramble } from '../utils/wordOrder';
import { Button } from './Button';
import { LookupHint } from './LookupWords';
import { PracticeControls } from './PracticeControls';
import { SentenceBuilder, describeWrongOrder } from './SentenceBuilder';
import { SpeakButton } from './SpeakButton';

interface BuildAppProps {
  word: Word;
  practice: PracticeActions;
  taskKey: string;
  /** A right answer waits for "Next", or not any more. */
  onRight?: (isRight: boolean) => void;
}

const createTask = (word: Word) => {
  // Only words with such a sentence are asked, see `FITS`
  const [{ phrase }] = shuffle(findBuildSentences(word));
  return { sentence: phrase, words: scramble(phrase), placed: [] as number[], result: null as null | 'correct' | 'wrong' | 'shown', rightWords: 0 };
};

/** "Make a sentence": its words are put in order. Nothing is typed, so it marks nothing as learned. */
export const BuildApp: React.FC<BuildAppProps> = ({ word, practice, taskKey, onRight }) => {
  const { task, change, restart } = useSavedTask(taskKey, word, () => createTask(word));
  const { sentence, words, placed, result, rightWords } = task;
  const isCorrect = result === 'correct';
  const isAnswered = isCorrect || result === 'shown';

  const entry = useContext(EntryContext);
  const play = useSound();
  const flagsRef = useRef<HTMLSpanElement>(null);
  const leave = (action: (() => void) | undefined) =>
    action &&
    (() => {
      restart();
      action();
    });
  const save = usePending(isAnswered ? leave(isCorrect ? practice.copyCurrent : practice.postponeCurrent) : undefined);
  useEffect(() => {
    onRight?.(isCorrect);
    return () => onRight?.(false);
    // The function is only a setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCorrect, word.id]);

  return (
    <>
      <div className="mt-4 flex items-start justify-between gap-2 md:mt-5">
        <div className="min-w-0">
          <h1 lang="uk" className="break-words text-[28px] font-bold leading-[1.15] md:text-[36px]">
            {word.ukrainian}
          </h1>
          <p className="mt-1.5 text-muted">Put the sentence in order.</p>
        </div>
        <span ref={flagsRef} className="shrink-0">
          <SpeakButton text={sentence} label="Listen to the sentence" className="-mr-1.5" />
        </span>
      </div>
      <div className="mt-3.5 md:mt-5">
        <SentenceBuilder
          flagsRef={flagsRef}
          words={words}
          sentence={sentence}
          placed={placed}
          isAnswered={isAnswered}
          onRight={() => {
            play('right');
            change({ result: 'correct' });
          }}
          onWrong={count => {
            play('wrong');
            if (entry) recordWrong(entry);
            change({ result: 'wrong', rightWords: count });
          }}
          onChange={next => change({ placed: next, result: null })}
        />
      </div>
      <div role="status" className="min-h-[72px] px-0.5 pt-2.5 font-semibold leading-snug">
        {isCorrect && <span className="text-ok-ink">Correct. </span>}
        {result === 'shown' && 'This is the sentence. It will come up again. '}
        {result === 'wrong' && <span className="text-warn-ink">{describeWrongOrder(rightWords)}</span>}
        {isAnswered && (
          <span className="font-medium">
            {word.english} — <span lang="uk">{word.ukrainian}</span>
          </span>
        )}
      </div>
      <div className="flex min-h-12 items-center">
        {isAnswered ? (
          <Button
            autoFocus
            onClick={() => {
              play('next');
              save();
            }}
          >
            Next
          </Button>
        ) : (
          <div className="-ml-3 flex flex-wrap gap-x-2">
            <PracticeControls
              canPutOff={practice.canPutOff}
              onShowAnswer={() => change({ result: 'shown' })}
              onPutOff={leave(practice.putOffCurrent)}
              onKnow={leave(practice.knowCurrent)}
            />
          </div>
        )}
      </div>
      <LookupHint />
    </>
  );
};
