import React, { useState } from 'react';
import { useFitText } from '../hooks/useFitText';
import { useListenHint } from '../hooks/useShakeHint';
import { explainTyped } from '../mistakes';
import useSpeech from '../hooks/useSpeech';
import { Question, QuestionStep, createQuestions } from '../mixUps';
import { useGroupSteps } from '../progress/useGroupSteps';
import { PracticeActions } from '../progress/usePractice';
import { MixUp } from '../types/vocabulary';
import { matchesAnswer } from '../utils/answer';
import { AnswerOptions } from './AnswerOptions';
import { GroupActions, MeetActions } from './GroupActions';
import { GroupLearned, useGroupRounds } from './GroupLearned';
import { InputField } from './InputField';
import { LookupHint } from './LookupWords';
import { MixUpMeet } from './MixUpMeet';
import { SentenceText } from './SentenceText';
import { SpeakButton } from './SpeakButton';
import { StepList } from './StepList';

type Step = 'meet' | QuestionStep;

const STEPS: { step: Step; label: string }[] = [
  { step: 'meet', label: 'Look' },
  { step: 'choose', label: 'Choose' },
  { step: 'listen', label: 'Listen' },
  { step: 'write', label: 'Write' },
];

interface MixUpAppProps {
  group: MixUp;
  practice: PracticeActions;
  isReview: boolean;
}

const MixUpRound: React.FC<MixUpAppProps> = ({ group, practice, isReview }) => {
  const { canSpeak: canListen } = useSpeech();
  const [questions] = useState(() => createQuestions(group));
  const { question, queue, setQueue, answer, isAnswered, change, settle, reject, remind, next, finish } = useGroupSteps<Question>({
    mode: 'mixups',
    group,
    practice,
    isReview,
    createForReview: () => questions.forReview(canListen),
    createAgain: ({ step, word }) => questions.create(step, word),
  });
  const { value, picked, result, hint } = answer;
  const spoken = question && (group.listen === 'sentence' ? question.phrase : question.word.speech ?? question.word.english);
  const flagsRef = useListenHint(question?.step === 'listen' && !isAnswered, [spoken || undefined], `${question?.phrase} ${queue.length}`);
  const boxRef = useFitText<HTMLDivElement>(`${question?.phrase} ${question?.step} ${result}`);

  const check = () => {
    if (!question || isAnswered) return next();
    if (matchesAnswer(value, [question.word.english])) return settle('correct');
    if (value.trim() === '') return remind('Type the word in English first.');
    const other = group.words.find(({ english }) => matchesAnswer(value, [english]));
    reject(
      other
        ? `“${other.english}” is “${other.ukrainian}”. Try again.`
        : explainTyped(value, question.word, 'Not quite. Check the spelling and try again.')
    );
  };

  const skipListening = () => {
    const rest = queue.filter(({ step }) => step !== 'listen');
    if (rest.length > 0) setQueue(rest);
    else finish();
  };

  const shownSteps = STEPS.filter(({ step }) => step !== 'listen' || (canListen && group.listen));

  return (
    <>
      {!isReview && <StepList steps={shownSteps} current={question?.step ?? 'meet'} />}

      {!question ? (
        <>
          <MixUpMeet group={group} />
          <MeetActions practice={practice} onNext={() => setQueue(questions.forLearning(canListen))} />
        </>
      ) : (
        <>
          {/* One height for every question, so the answers below never move */}
          <div
            ref={boxRef}
            className="-mx-4 mt-4 h-[176px] overflow-y-auto overflow-x-hidden px-4 short:mt-2 short:h-[130px]"
          >
            {question.step === 'write' ? (
              <h1
                lang="uk"
                className="mb-3 break-words text-[calc(30px*var(--fit))] font-bold leading-[1.15] md:text-[calc(38px*var(--fit))]"
              >
                {question.word.ukrainian}
              </h1>
            ) : (
              <div className="mb-3 flex items-center justify-between gap-2">
                <h1 className="text-[calc(19px*var(--fit))] font-bold">
                  {question.step === 'choose'
                    ? 'Which word fits?'
                    : group.listen === 'sentence'
                      ? 'Which word is in the sentence?'
                      : 'Which word do you hear?'}
                </h1>
                {question.step === 'listen' && spoken && (
                  <span ref={flagsRef} className="shrink-0">
                    <SpeakButton text={spoken} label="Listen" isLarge className="-mr-2" />
                  </span>
                )}
              </div>
            )}
            {(question.step !== 'listen' || isAnswered) && (
              <p className="text-[calc(21px*var(--fit))] leading-normal [text-wrap:pretty] md:text-[calc(24px*var(--fit))]">
                {question.step === 'listen' && group.listen === 'word' ? (
                  <>
                    <strong>{question.word.english}</strong> — <span lang="uk">{question.word.ukrainian}</span>
                  </>
                ) : (
                  <SentenceText
                    parts={question.parts}
                    mode="gap"
                    answer={!isAnswered ? 'hidden' : result === 'correct' ? 'correct' : 'shown'}
                  />
                )}
              </p>
            )}
          </div>

          {question.step === 'write' ? (
            <InputField
              value={value}
              onChange={newValue => change({ value: newValue })}
              onSubmit={check}
              state={result === 'correct' ? 'correct' : hint ? 'wrong' : 'neutral'}
              isAnswered={isAnswered}
            />
          ) : (
            <AnswerOptions
              layout={group.words.length > 3 ? 'grid' : 'row'}
              options={group.words.map(({ english }) => english)}
              answer={question.word.english}
              picked={picked}
              onPick={english => settle(english === question.word.english ? 'correct' : 'wrong', { picked: english })}
            />
          )}

          <div role="status" className="h-[104px] overflow-y-auto px-0.5 pt-2.5 font-semibold leading-snug">
            {result === 'correct' && <span className="text-ok-ink">Correct.</span>}
            {result === 'wrong' && <span className="text-warn-ink">It is “{question.word.english}”. </span>}
            {result === 'shown' && `The answer is “${question.word.english}”. It will come up again. `}
            {(result === 'wrong' || result === 'shown') && (
              <span lang="uk" className="font-medium">
                {group.tip}
              </span>
            )}
            {!isAnswered && hint && <span className="text-warn-ink">{hint}</span>}
          </div>

          <GroupActions
            practice={practice}
            isAnswered={isAnswered}
            hasInput={question.step === 'write'}
            onNext={next}
            onShowAnswer={question.step === 'write' ? () => settle('shown', { value: '' }) : undefined}
          >
            {question.step === 'listen' && (
              <button type="button" onClick={skipListening} className="text-button">
                Can’t listen now
              </button>
            )}
          </GroupActions>
        </>
      )}
      <LookupHint />
    </>
  );
};

/** Practice of words that are easy to confuse: meet them, choose, listen, and write at the end. */
export const MixUpApp: React.FC<MixUpAppProps> = ({ practice, ...props }) => {
  const canListen = useSpeech().canSpeak;
  const { round, learned, goOn, actions } = useGroupRounds('mixups', props.group.id, props.group.words.map(({ english }) => english), props.isReview, practice);
  if (learned) return <GroupLearned names={learned} noun="group" onNext={goOn} />;

  return (
    <MixUpRound
      // Voices load a moment after the page. A review that has already begun without them starts again with listening
      key={`${props.group.id} ${round} ${props.isReview && canListen}`}
      {...props}
      practice={actions}
    />
  );
};
