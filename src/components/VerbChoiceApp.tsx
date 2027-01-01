import React, { useContext, useEffect } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useSound } from '../hooks/useSound';
import { recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { useSavedTask } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { createFormQuestions } from '../verbChoice';
import { IrregularVerb } from '../types/vocabulary';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { LookupHint } from './LookupWords';
import { PracticeControls } from './PracticeControls';
import { SentenceText } from './SentenceText';
import { SpeakButton } from './SpeakButton';

interface VerbChoiceAppProps {
  verb: IrregularVerb;
  practice: PracticeActions;
  taskKey: string;
  /** A right answer waits for "Next", or not any more. */
  onRight?: (isRight: boolean) => void;
}

/** The easy step before all three forms are typed: the form that fits is tapped. It marks nothing as learned. */
export const VerbChoiceApp: React.FC<VerbChoiceAppProps> = ({ verb, practice, taskKey, onRight }) => {
  const { task, change, restart } = useSavedTask(taskKey, verb, () => ({ questions: createFormQuestions(verb), position: 0, picked: '', isMissed: false }));
  const { questions, position, picked, isMissed } = task;
  const { label, sentence, options, answer, reason } = questions[position];
  const isRight = picked === answer;
  const isLast = position === questions.length - 1;
  const isDone = isLast && isRight && !isMissed;

  const entry = useContext(EntryContext);
  const play = useSound();
  const save = usePending(
    isDone
      ? () => {
          restart();
          practice.copyCurrent?.();
        }
      : undefined
  );
  useEffect(() => {
    onRight?.(isDone);
    return () => onRight?.(false);
    // The function is only a setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDone, verb.id]);

  const next = () => {
    play('next');
    if (isDone) return save();
    if (!isLast) return change({ position: position + 1, picked: '' });
    restart();
    practice.missCurrent?.();
  };
  const leave = (action: (() => void) | undefined) =>
    action &&
    (() => {
      restart();
      action();
    });

  return (
    <>
      <h1 lang="uk" className="mt-4 break-words text-[28px] font-bold leading-[1.15] md:text-[36px]">
        {verb.ukrainian}
      </h1>
      <h2 className="mb-1 mt-3 text-[19px] font-bold">
        Which form fits? <span className="font-semibold text-muted">{label}</span>
      </h2>
      <div className="mb-4 flex min-h-[72px] items-start justify-between gap-2">
        <p className="min-w-0 text-[22px] leading-normal [text-wrap:pretty] md:text-[25px]">
          <SentenceText parts={sentence.parts} mode="gap" answer={!picked ? 'hidden' : isRight ? 'correct' : 'shown'} />
        </p>
        {/* Before the answer the voice would give it away. Its place is kept, so that the text does not move */}
        {picked ? <SpeakButton text={sentence.speech} label="Listen to the sentence" className="-mr-1.5" /> : <span className="-mr-1.5 h-11 w-[84px] flex-none" />}
      </div>
      <AnswerOptions
        layout="row"
        options={options}
        answer={answer}
        picked={picked}
        onPick={option => {
          play(option === answer ? 'right' : 'wrong');
          if (option !== answer && entry) recordWrong(entry, true);
          change({ picked: option, isMissed: isMissed || option !== answer });
        }}
      />
      <div role="status" className="min-h-[72px] px-0.5 pt-2.5 font-semibold leading-snug">
        {picked && (isRight ? <span className="text-ok-ink">Correct.</span> : <span className="text-warn-ink">Not quite. This verb will come up again.</span>)}
        {picked && (
          <span className="block font-medium">
            {!isRight && reason && `${reason} `}
            {verb.base}, {verb.past}, {verb.participle}
          </span>
        )}
      </div>
      <div className="flex min-h-12 items-center">
        {picked ? (
          <Button autoFocus onClick={next}>
            Next
          </Button>
        ) : (
          <div className="-ml-3 flex flex-wrap gap-x-2">
            <PracticeControls canPutOff={practice.canPutOff} onPutOff={leave(practice.putOffCurrent)} onKnow={leave(practice.knowCurrent)} />
          </div>
        )}
      </div>
      <LookupHint />
    </>
  );
};
