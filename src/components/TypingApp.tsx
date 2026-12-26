import React, { useState } from 'react';
import { useJustRight } from '../hooks/useJustRight';
import {
  MIN_ACCURACY,
  TypingResult,
  clearRun,
  getBest,
  loadRun,
  loadTypingLevel,
  saveMisses,
  saveResult,
  saveRun,
  saveTypingLevel,
} from '../progress/typing';
import { LEVELS, Level } from '../shadowing';
import { getTrickyKeys } from '../trickyKeys';
import { TypingText, getAccuracy, getSpeed, pressKey } from '../typing';
import { Button } from './Button';
import { PracticeFrame } from './PracticeFrame';
import { ProgressLine } from './ProgressLine';
import { Segmented } from './Segmented';
import { TrickyKeys } from './TrickyKeys';
import { TypingField, TypingStats } from './TypingField';

interface TypingRoundProps {
  item: TypingText;
  level: Level;
  onAgain: () => void;
  next?: TypingText;
  onOpenNext: () => void;
  /** The one-minute practice of these letters. */
  onPracticeKeys: (letters: string[]) => void;
}

const TypingRound: React.FC<TypingRoundProps> = ({ item: { text }, level, onAgain, next, onOpenNext, onPracticeKeys }) => {
  const pieces = text[level];
  const [run, setRun] = useState(() => loadRun(text.id, level, pieces));
  /** The best result before this round. */
  const [best] = useState<TypingResult | undefined>(() => getBest(text.id, level));

  const isEnded = run.piece === pieces.length;
  // Enter right after the last letter must not skip the results
  const isJustEnded = useJustRight(isEnded);

  const handleKey = (isRight: boolean) => {
    const after = pressKey(run, pieces, isRight, performance.now());
    setRun(after);
    if (after.piece === run.piece) return;
    if (after.piece < pieces.length) return saveRun(text.id, level, after);
    clearRun(text.id, level);
    saveResult(text.id, level, { speed: getSpeed(after) ?? 0, accuracy: getAccuracy(after) ?? 0 });
    saveMisses(after.missed);
  };

  if (isEnded) {
    const speed = getSpeed(run);
    const accuracy = getAccuracy(run);
    const isAccurate = accuracy !== undefined && accuracy >= MIN_ACCURACY;
    const isBest = isAccurate && speed !== undefined && (!best || speed > best.speed);
    const tricky = getTrickyKeys(run.missed);
    const hasTricky = tricky.length > 0;
    return (
      <>
        <div role="status">
          <h2 className="mt-6 text-[34px] font-bold leading-[1.15]">{isBest && best ? 'Your new best!' : 'Well done!'}</h2>
          <TypingStats run={run} />
          <p className="mt-4 text-[17px] text-muted">
            {run.mistakes === 0 ? 'No mistakes.' : `${run.mistakes} ${run.mistakes === 1 ? 'mistake' : 'mistakes'}.`}
            {!isAccurate && ` Try it more slowly: a best result needs ${MIN_ACCURACY}% accuracy.`}
            {best && ` Your best before: ${best.speed} characters a minute, ${best.accuracy}% accuracy.`}
          </p>
          {hasTricky && <TrickyKeys title="Your tricky keys" letters={tricky} misses={run.missed} />}
        </div>
        <div className="mt-6 flex flex-wrap gap-2.5">
          {hasTricky && (
            <Button takesEnter onClick={() => !isJustEnded() && onPracticeKeys(tricky)}>
              Practice these keys, 1 minute
            </Button>
          )}
          {next && (
            <Button variant={hasTricky ? 'outline' : 'primary'} takesEnter={!hasTricky} onClick={() => !isJustEnded() && onOpenNext()}>
              Next: “{next.title}”
            </Button>
          )}
          <Button variant={next || hasTricky ? 'outline' : 'primary'} onClick={onAgain}>
            Again
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <TypingStats run={run} />
      <ProgressLine done={run.piece} total={pieces.length} label="sentences" className="mt-3" />
      <TypingField piece={pieces[run.piece]} run={run} onKey={handleKey} isLong />
      <p className="mt-4 text-[15px] text-muted">
        {level === 'easy' ? 'Adapted from' : 'From'} {text.source}
        {best && `. Your best: ${best.speed} characters a minute.`}
      </p>
      {run.piece > 0 && (
        <Button variant="outline" className="mt-3" onClick={onAgain}>
          Start again
        </Button>
      )}
    </>
  );
};

type TypingAppProps = Omit<TypingRoundProps, 'level' | 'onAgain'>;

/** A text of Shadowing to type, sentence by sentence, with a keyboard that shows each key. */
export const TypingApp: React.FC<TypingAppProps> = props => {
  const [level, setLevel] = useState(loadTypingLevel);
  const [round, setRound] = useState(0);
  return (
    <PracticeFrame isTight>
      <Segmented
        label="Version of the text"
        value={level}
        onChange={value => {
          setLevel(value);
          saveTypingLevel(value);
        }}
        options={LEVELS}
        isRaised
      />
      <TypingRound
        key={`${level} ${round}`}
        {...props}
        level={level}
        onAgain={() => {
          clearRun(props.item.text.id, level);
          setRound(round + 1);
        }}
      />
    </PracticeFrame>
  );
};
