import React, { useState } from 'react';
import { useSound } from '../hooks/useSound';
import { usePending } from '../progress/pending';
import { Button } from './Button';
import { InputField } from './InputField';
import { LookupWords } from './LookupWords';
import { SpeakButton, SpeakPlace } from './SpeakButton';

export interface TaskProps<T> {
  task: T;
  rules: Record<string, string>;
  /** In mixed practice: the topic, which is named after the answer. */
  source?: { title: string; onOpen: () => void };
  /** Something was not right at once. A story has several parts. */
  onMiss: (part?: number) => void;
  onNext: (isAgain: boolean) => void;
}

type Result = 'correct' | 'wrong' | 'shown' | null;

export const TITLE = 'mb-2 text-[19px] font-bold';
export const SENTENCE = 'min-w-0 text-[22px] leading-normal [text-wrap:pretty] md:text-[25px]';

/** What was wrong or right, and the rule behind it. */
export const Feedback: React.FC<{ result?: Result; message?: string; rule?: string; source?: TaskProps<unknown>['source'] }> = ({ result, message, rule, source }) => (
  <div role="status" className={`px-0.5 pt-2.5 font-semibold leading-snug ${source ? 'min-h-[128px]' : 'min-h-[84px]'}`}>
    {source && result && (
      <span className="mb-1 flex flex-wrap items-center gap-x-3">
        <span className="rounded-md bg-finger-left px-2 text-[15px] font-bold">{source.title}</span>
        <button type="button" onClick={source.onOpen} className="text-button">
          Explanation
        </button>
      </span>
    )}
    {result === 'correct' && <span className="text-ok-ink">Correct. </span>}
    {result === 'wrong' && <span className="text-warn-ink">Not quite. It will come up again. </span>}
    {result === 'shown' && <span className="text-warn-ink">It will come up again. </span>}
    {message && <span className="text-warn-ink">{message} </span>}
    {rule && (
      <span className="font-medium">
        <LookupWords text={rule} />
      </span>
    )}
  </div>
);

/** Answers, sounds and "Next", the same for every kind of task. */
export const useTask = ({ onMiss, onNext }: Pick<TaskProps<unknown>, 'onMiss' | 'onNext'>) => {
  const [result, setResult] = useState<Result>(null);
  const [hint, setHint] = useState({ message: '', rule: '' });
  const play = useSound();
  const save = usePending(result === 'correct' ? () => onNext(false) : undefined);
  return {
    result,
    hint,
    clearHint: () => setHint({ message: '', rule: '' }),
    settle: (value: Exclude<Result, null>) => {
      play(value === 'correct' ? 'right' : value);
      if (value !== 'correct') onMiss();
      setHint({ message: '', rule: '' });
      setResult(value);
    },
    /** The learner tries again. */
    reject: (message: string, rule = '') => {
      play('wrong');
      onMiss();
      setHint({ message, rule });
    },
    /** Nothing was answered yet, so it is no mistake. */
    remind: (message: string) => setHint({ message, rule: '' }),
    next: () => {
      play('next');
      if (result === 'correct') save();
      else onNext(true);
    },
  };
};

export const Actions: React.FC<{ isAnswered: boolean; onNext: () => void; onShow?: () => void; children?: React.ReactNode }> = ({ isAnswered, onNext, onShow, children }) => (
  <div className="flex min-h-12 flex-wrap items-center gap-2">
    {isAnswered ? (
      <Button autoFocus onClick={onNext}>
        Next
      </Button>
    ) : (
      <>
        {children}
        {onShow && (
          <button type="button" onMouseDown={e => e.preventDefault()} onClick={onShow} className={`text-button ${children ? '' : '-ml-3'}`}>
            Show answer
          </button>
        )}
      </>
    )}
  </div>
);

interface TypedAnswerProps {
  value: string;
  onType: (value: string) => void;
  onSubmit: () => void;
  result: Result;
  /** There is a hint after a wrong try. */
  isWrong: boolean;
}

export const TypedAnswer: React.FC<TypedAnswerProps> = ({ value, onType, onSubmit, result, isWrong }) => (
  <InputField
    value={value}
    onChange={typed => result === null && onType(typed)}
    onSubmit={onSubmit}
    state={result === 'correct' ? 'correct' : isWrong ? 'wrong' : 'neutral'}
    isAnswered={result !== null}
  />
);

/** The sentence with the flags on the right. Their place is kept, so that the text does not move. */
export const Spoken: React.FC<{ text: string; isShown: boolean; children: React.ReactNode }> = ({ text, isShown, children }) => (
  <div className="mb-4 flex min-h-[72px] items-start justify-between gap-2">
    {children}
    {isShown ? <SpeakButton text={text} label={`Listen: ${text}`} className="-mr-1.5" /> : <SpeakPlace />}
  </div>
);
