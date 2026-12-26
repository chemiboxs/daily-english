import React, { useEffect, useState } from 'react';
import { useJustRight } from '../hooks/useJustRight';
import { PRACTICE_TIME, makeLines } from '../trickyKeys';
import { NEW_RUN, pressKey } from '../typing';
import { Button } from './Button';
import { PracticeFrame } from './PracticeFrame';
import { ProgressLine } from './ProgressLine';
import { TrickyKeys } from './TrickyKeys';
import { TypingField, TypingStats } from './TypingField';

interface TrickyKeysAppProps {
  letters: string[];
  onClose: () => void;
}

const Round: React.FC<TrickyKeysAppProps & { onAgain: () => void }> = ({ letters, onClose, onAgain }) => {
  const [lines] = useState(() => makeLines(letters));
  const [run, setRun] = useState(NEW_RUN);
  /** The clock starts with the first key. */
  const [startedAt, setStartedAt] = useState<number>();
  const [left, setLeft] = useState(PRACTICE_TIME);
  const isEnded = left === 0 || run.piece === lines.length;
  // The time ends in the middle of a word, and Enter or Space must not skip the results
  const isJustEnded = useJustRight(isEnded);

  useEffect(() => {
    if (startedAt === undefined || isEnded) return;
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil(PRACTICE_TIME - (performance.now() - startedAt) / 1000))), 200);
    return () => clearInterval(timer);
  }, [startedAt, isEnded]);

  if (isEnded) {
    return (
      <>
        <div role="status">
          <h2 className="text-[34px] font-bold leading-[1.15]">Well done!</h2>
          <TypingStats run={run} />
          <TrickyKeys title="Your tricky keys in this minute" letters={letters} misses={run.missed} />
        </div>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button takesEnter onClick={() => !isJustEnded() && onAgain()}>
            Again, 1 minute
          </Button>
          <Button variant="outline" onClick={onClose}>
            Back to the texts
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <p className="flex justify-between gap-3 text-[17px]">
        <span className="font-bold">{letters.map(letter => letter.toUpperCase()).join(', ')}</span>
        <span className="tabular-nums text-muted">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} left
        </span>
      </p>
      <ProgressLine done={PRACTICE_TIME - left} total={PRACTICE_TIME} label="seconds" className="mt-3" />
      <TypingField
        piece={lines[run.piece]}
        run={run}
        onKey={isRight => {
          const now = performance.now();
          if (startedAt === undefined) setStartedAt(now);
          setRun(pressKey(run, lines, isRight, now));
        }}
      />
    </>
  );
};

/** One minute of words with the letters that were often wrong. */
export const TrickyKeysApp: React.FC<TrickyKeysAppProps> = props => {
  const [round, setRound] = useState(0);
  return (
    <PracticeFrame isTight>
      <Round key={round} {...props} onAgain={() => setRound(round + 1)} />
    </PracticeFrame>
  );
};
