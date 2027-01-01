import React from 'react';
import { explainTyped } from '../mistakes';
import { useGroupSteps } from '../progress/useGroupSteps';
import { PracticeActions } from '../progress/usePractice';
import { TalkQuestion, createAgain, createForLearning, createForReview, getReplyParts, getTalkAnswers } from '../talks';
import { TalkSet } from '../types/vocabulary';
import { matchesAnswer } from '../utils/answer';
import { AnswerOptions } from './AnswerOptions';
import { GroupActions, MeetActions } from './GroupActions';
import { GroupLearned, useGroupRounds } from './GroupLearned';
import { InputField } from './InputField';
import { LookupHint, LookupWords } from './LookupWords';
import { SentenceBuilder } from './SentenceBuilder';
import { SentenceText } from './SentenceText';
import { SpeakButton } from './SpeakButton';
import { StepList } from './StepList';
import { TalkBubble } from './TalkBubbles';
import { TalkMeet } from './TalkMeet';

const STEPS = [
  { step: 'meet', label: 'Look' },
  { step: 'choose', label: 'Choose' },
  { step: 'build', label: 'Sentence' },
  { step: 'write', label: 'Write' },
];

interface TalkAppProps {
  set: TalkSet;
  practice: PracticeActions;
  isReview: boolean;
}

const TalkRound: React.FC<TalkAppProps> = ({ set, practice, isReview }) => {
  const { question, queue, setQueue, answer, isAnswered, change, settle, reject, remind, next } = useGroupSteps<TalkQuestion>({
    mode: 'talk',
    group: set,
    practice,
    isReview,
    createForReview: () => createForReview(set),
    createAgain,
  });
  const { value, picked, result, hint } = answer;

  const check = () => {
    if (!question || isAnswered) return next();
    if (matchesAnswer(value.replace(/[.!?]+\s*$/, ''), getTalkAnswers(question.talk.english)))
      return settle('correct');
    if (value.trim() === '') return remind('Type the expression in English first.');
    reject(explainTyped(value.replace(/[.!?]+\s*$/, ''), question.talk, 'Not quite. Check the spelling and try again.'));
  };

  if (!question) {
    return (
      <>
        <StepList steps={STEPS} current="meet" />
        <TalkMeet set={set} />
        <MeetActions practice={practice} onNext={() => setQueue(createForLearning(set))} />
        <LookupHint />
      </>
    );
  }

  const { step, kind, talk, line, reply, options } = question;
  const parts = getReplyParts(reply, talk.english);

  return (
    <>
      {!isReview && <StepList steps={STEPS} current={step} />}

      <div className="mb-4 mt-4 flex min-h-[132px] flex-col gap-2 short:mt-2">
        {kind === 'meaning' && (
          <>
            <h1 className="text-[19px] font-bold">What does it mean?</h1>
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 text-[30px] font-bold leading-[1.15] md:text-[38px]">{talk.english}</p>
              <SpeakButton text={talk.english} label={`Listen: ${talk.english}`} className="-mr-1.5" />
            </div>
          </>
        )}
        {kind === 'reply' && (
          <>
            <h1 className="text-[19px] font-bold leading-snug">
              <LookupWords text={talk.choice.situation} /> What do you say?
            </h1>
            <TalkBubble speech={line}>
              <LookupWords text={line} />
            </TalkBubble>
          </>
        )}
        {kind === 'build' && (
          <>
            <h1 className="text-[19px] font-bold">Put the answer in order</h1>
            <TalkBubble speech={line}>
              <LookupWords text={line} />
            </TalkBubble>
            <p lang="uk" className="font-semibold">
              {question.ukrainian}
            </p>
          </>
        )}
        {kind === 'write' && (
          <>
            <h1 lang="uk" className="text-[26px] font-bold leading-[1.15] md:text-[34px]">
              {talk.ukrainian}
            </h1>
            <TalkBubble speech={line}>
              <LookupWords text={line} />
            </TalkBubble>
            <TalkBubble speech={isAnswered ? reply : undefined} sizeFor={reply} isMine>
              <SentenceText
                parts={parts}
                mode="gap"
                answer={!isAnswered ? 'hidden' : result === 'correct' ? 'correct' : 'shown'}
              />
            </TalkBubble>
          </>
        )}
      </div>

      {step === 'choose' && (
        <AnswerOptions
          layout="column"
          options={options}
          answer={kind === 'meaning' ? talk.meaning : reply}
          picked={picked}
          onPick={option => settle(option === (kind === 'meaning' ? talk.meaning : reply) ? 'correct' : 'wrong', { picked: option })}
        />
      )}
      {step === 'build' && (
        <SentenceBuilder
          key={`${talk.english} ${queue.length}`}
          words={options}
          sentence={reply}
          placed={answer.placed}
          isAnswered={isAnswered}
          onRight={() => settle('correct')}
          onWrong={() => reject('Not quite. Tap a word to take it back.')}
          onChange={placed => change({ placed })}
        />
      )}
      {step === 'write' && (
        <InputField
          value={value}
          onChange={newValue => change({ value: newValue })}
          onSubmit={check}
          state={result === 'correct' ? 'correct' : hint ? 'wrong' : 'neutral'}
          isAnswered={isAnswered}
        />
      )}

      <div
        role="status"
        className="flex min-h-[76px] items-start justify-between gap-2 px-0.5 pt-2.5 font-semibold leading-snug"
      >
        <span>
          {result === 'correct' && <span className="text-ok-ink">Correct. </span>}
          {result === 'wrong' && <span className="text-warn-ink">Not this one. It will come up again. </span>}
          {result === 'shown' && 'It will come up again. '}
          {isAnswered && step === 'choose' && (
            <span className="font-medium">
              {talk.english} — <span lang="uk">{talk.ukrainian}</span>
            </span>
          )}
          {!isAnswered && hint && <span className="text-warn-ink">{hint}</span>}
        </span>
        {isAnswered && (kind === 'reply' || kind === 'build') && (
          <SpeakButton text={reply} label={`Listen: ${reply}`} className="-mr-1.5 -mt-1.5" />
        )}
      </div>

      <GroupActions
        practice={practice}
        isAnswered={isAnswered}
        hasInput={step === 'write'}
        onNext={next}
        onShowAnswer={step !== 'choose' ? () => settle('shown', { value: '' }) : undefined}
      />
      <LookupHint />
    </>
  );
};

/** Short replies for a conversation: meet them, choose, put a sentence in order, and write at the end. */
export const TalkApp: React.FC<TalkAppProps> = ({ practice, ...props }) => {
  const { round, learned, goOn, actions } = useGroupRounds('talk', props.set.id, props.set.items.map(({ english }) => english), props.isReview, practice);
  if (learned) return <GroupLearned names={learned} noun="set" onNext={goOn} />;

  return (
    <TalkRound
      key={`${props.set.id} ${round}`}
      {...props}
      practice={actions}
    />
  );
};
