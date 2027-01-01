import React, { useRef, useState } from 'react';
import { PrepositionQuestion, PrepositionStep, createQuestions } from '../prepositions';
import { useGroupSteps } from '../progress/useGroupSteps';
import { PracticeActions } from '../progress/usePractice';
import { PrepositionGroup } from '../types/vocabulary';
import { describeWrong, matchesAnswer } from '../utils/answer';
import { AnswerOptions } from './AnswerOptions';
import { GroupActions, MeetActions } from './GroupActions';
import { GroupLearned, useGroupRounds } from './GroupLearned';
import { InputField } from './InputField';
import { LookupHint, LookupWords } from './LookupWords';
import { MixUpMeet } from './MixUpMeet';
import { SentenceBuilder, describeWrongOrder } from './SentenceBuilder';
import { SentenceText } from './SentenceText';
import { SpeakButton, SpeakPlace } from './SpeakButton';
import { StepList } from './StepList';

const STEPS: { step: 'meet' | PrepositionStep; label: string }[] = [
  { step: 'meet', label: 'Look' },
  { step: 'choose', label: 'Choose' },
  { step: 'fact', label: 'True?' },
  { step: 'build', label: 'Sentence' },
  { step: 'write', label: 'Write' },
];

const TITLES: Record<PrepositionStep, string> = {
  choose: 'Which word fits?',
  fact: 'True or false?',
  build: 'Put the sentence in order',
  write: 'Type the missing word',
};

interface PrepositionAppProps {
  group: PrepositionGroup;
  practice: PracticeActions;
  isReview: boolean;
}

const PrepositionRound: React.FC<PrepositionAppProps> = ({ group, practice, isReview }) => {
  const [questions] = useState(() => createQuestions(group));
  const { question, queue, setQueue, answer, isAnswered, change, settle, reject, remind, next } = useGroupSteps<PrepositionQuestion>({
    mode: 'prepositions',
    group,
    practice,
    isReview,
    createForReview: questions.forReview,
    createAgain: questions.createAgain,
  });
  const { value, picked, result, hint } = answer;
  const flagsRef = useRef<HTMLSpanElement>(null);

  const check = () => {
    if (!question || question.step === 'fact' || isAnswered) return next();
    if (matchesAnswer(value, [question.word.english])) return settle('correct');
    if (value.trim() === '') return remind('Type the missing word first.');
    reject(describeWrong(value, 'Not quite. Try again.'));
  };

  if (!question) {
    return (
      <>
        <StepList steps={STEPS} current="meet" />
        <MixUpMeet group={group} />
        <MeetActions practice={practice} onNext={() => setQueue(questions.forLearning())} />
        <LookupHint />
      </>
    );
  }

  const { step } = question;
  const sentence = question.step === 'fact' ? question.fact.text : question.phrase;
  const names = group.words.map(({ english }) => english);

  return (
    <>
      {!isReview && <StepList steps={STEPS} current={step} />}

      <div className="mb-4 mt-4 min-h-[136px] md:min-h-[116px] short:mt-2 short:min-h-0">
        <h2 className="mb-2 text-[19px] font-bold">{TITLES[step]}</h2>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[22px] leading-normal [text-wrap:pretty] md:text-[25px]">
            {question.step === 'build' ? (
              <span lang="uk" className="text-[17px] text-muted">
                {group.tip}
              </span>
            ) : question.step === 'fact' ? (
              <LookupWords text={sentence} />
            ) : (
              <SentenceText
                parts={question.parts}
                mode="gap"
                answer={!isAnswered ? 'hidden' : result === 'correct' ? 'correct' : 'shown'}
              />
            )}
          </p>
          {/* Before the answer the voice would give the word away. With an order to find it is a help. Its place is kept, so that the text does not move */}
          {isAnswered || step === 'fact' || step === 'build' ? (
            <span ref={flagsRef} className="shrink-0">
              <SpeakButton text={sentence} label={`Listen: ${sentence}`} className="-mr-1.5" />
            </span>
          ) : (
            <SpeakPlace />
          )}
        </div>
        {step === 'write' && <p className="mt-1.5 text-muted">Choose from: {names.join(', ')}</p>}
      </div>

      {question.step === 'fact' && (
        <AnswerOptions
          layout="row"
          options={['True', 'False']}
          answer={question.fact.isTrue ? 'True' : 'False'}
          picked={picked}
          onPick={option => settle((option === 'True') === question.fact.isTrue ? 'correct' : 'wrong', { picked: option })}
        />
      )}
      {question.step === 'choose' && (
        <AnswerOptions
          layout="row"
          options={names}
          answer={question.word.english}
          picked={picked}
          onPick={option => settle(option === question.word.english ? 'correct' : 'wrong', { picked: option })}
        />
      )}
      {question.step === 'build' && (
        <SentenceBuilder
          flagsRef={flagsRef}
          key={`${question.phrase} ${queue.length}`}
          words={question.words}
          sentence={question.phrase}
          placed={answer.placed}
          isAnswered={isAnswered}
          onRight={() => settle('correct')}
          onWrong={rightWords => reject(describeWrongOrder(rightWords))}
          onChange={placed => change({ placed })}
        />
      )}
      {question.step === 'write' && (
        <InputField
          value={value}
          onChange={newValue => change({ value: newValue })}
          onSubmit={check}
          state={result === 'correct' ? 'correct' : hint ? 'wrong' : 'neutral'}
          isAnswered={isAnswered}
        />
      )}

      <div role="status" className="min-h-[72px] px-0.5 pt-2.5 font-semibold leading-snug">
        {result === 'correct' && <span className="text-ok-ink">Correct. </span>}
        {result === 'wrong' && question.step !== 'fact' && (
          <span className="text-warn-ink">It is “{question.word.english}”. </span>
        )}
        {result === 'wrong' && question.step === 'fact' && (
          <span className="text-warn-ink">Not quite. {question.fact.isTrue && 'It is true.'} </span>
        )}
        {result === 'shown' && step === 'build' && 'It will come up again. '}
        {result === 'shown' && question.step === 'write' && `It is “${question.word.english}”. It will come up again. `}
        {isAnswered && question.step === 'fact' && question.fact.right && (
          <span className="font-medium">
            <LookupWords text={question.fact.right} />
          </span>
        )}
        {(result === 'wrong' || result === 'shown') && (question.step !== 'fact' || question.fact.isTrue) && step !== 'build' && (
          <span lang="uk" className="font-medium">
            {group.tip}
          </span>
        )}
        {!isAnswered && hint && <span className="text-warn-ink">{hint} </span>}
        {/* The rule helps to try again */}
        {!isAnswered && hint && step === 'write' && /[a-z]/i.test(value) && (
          <span lang="uk" className="font-medium">
            {group.tip}
          </span>
        )}
      </div>

      <GroupActions
        practice={practice}
        isAnswered={isAnswered}
        hasInput={step === 'write'}
        onNext={next}
        onShowAnswer={step === 'build' || step === 'write' ? () => settle('shown', { value: '' }) : undefined}
      />
      <LookupHint />
    </>
  );
};

/** Prepositions that are easy to confuse: meet them, choose, decide what is true, put sentences in order, and write at the end. */
export const PrepositionApp: React.FC<PrepositionAppProps> = ({ practice, ...props }) => {
  const { round, learned, goOn, actions } = useGroupRounds('prepositions', props.group.id, props.group.words.map(({ english }) => english), props.isReview, practice);
  if (learned) return <GroupLearned names={learned} noun="group" onNext={goOn} />;

  return (
    <PrepositionRound
      key={`${props.group.id} ${round}`}
      {...props}
      practice={actions}
    />
  );
};
