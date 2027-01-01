import React, { useContext, useState } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useFitText } from '../hooks/useFitText';
import { useListenHint } from '../hooks/useShakeHint';
import { useSound } from '../hooks/useSound';
import { explainTyped } from '../mistakes';
import useSpeech from '../hooks/useSpeech';
import { Question, QuestionStep, createQuestions } from '../mixUps';
import { markHelped } from '../progress/difficult';
import { recordAnswered, recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { stepsKey, useSteps } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { MixUp } from '../types/vocabulary';
import { matchesAnswer } from '../utils/answer';
import { RESULT_SOUNDS } from '../utils/sounds';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { GroupLearned, useGroupRounds } from './GroupLearned';
import { InputField } from './InputField';
import { LookupHint } from './LookupWords';
import { MixUpMeet } from './MixUpMeet';
import { PracticeControls } from './PracticeControls';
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
  // Empty until the learner has met the words. A review starts with the questions
  const { queue, setQueue, answer, setAnswer, isMissed, isShown, setMissed } = useSteps<Question>(
    isReview ? undefined : stepsKey('mixups', group.id),
    group,
    () => (isReview ? questions.forReview(canListen) : [])
  );

  const question = queue[0] as Question | undefined;
  const { value, picked, result, hint } = answer;
  const isAnswered = result !== null;
  const spoken = question && (group.listen === 'sentence' ? question.phrase : question.word.speech ?? question.word.english);
  const flagsRef = useListenHint(question?.step === 'listen' && !isAnswered, [spoken || undefined], `${question?.phrase} ${queue.length}`);
  const boxRef = useFitText<HTMLDivElement>(`${question?.phrase} ${question?.step} ${result}`);

  const finish = () => {
    if (isReview && isMissed) return practice.postponeCurrent(isShown);
    // A new group is learned even with mistakes, because missed words come up again until they are right
    if (!isReview && isShown) markHelped('mixups', group.id, true, true);
    practice.learnCurrent();
  };

  const entry = useContext(EntryContext);
  const play = useSound();
  const settle = (change: Partial<typeof answer>) => {
    setAnswer({ ...answer, ...change });
    if (change.result) play(RESULT_SOUNDS[change.result]);
    if (change.result === 'wrong' && entry) recordWrong(entry);
    // It is practiced even if the last step is never reached
    if (change.result === 'correct') recordAnswered('mixups', group.id);
    if (change.result === 'wrong' || change.result === 'shown') setMissed(change.result === 'shown');
  };

  // The last answer counts even without "Next"
  const save = usePending(result === 'correct' && queue.length === 1 ? finish : undefined);

  const next = () => {
    if (!question) return;
    play('next');
    const rest = queue.slice(1);
    // A missed word comes up again at the end of the same step, if possible in another sentence
    if (result !== 'correct') {
      const later = rest.findIndex(({ step }) => step !== question.step);
      rest.splice(later === -1 ? rest.length : later, 0, questions.create(question.step, question.word));
    }
    if (rest.length === 0) save();
    else setQueue(rest);
  };

  const check = () => {
    if (!question || isAnswered) return next();
    if (matchesAnswer(value, [question.word.english])) return settle({ result: 'correct', hint: '' });
    if (value.trim() !== '') play('wrong');
    if (value.trim() !== '' && entry) recordWrong(entry);
    const other = group.words.find(({ english }) => matchesAnswer(value, [english]));
    setAnswer({
      ...answer,
      hint: other
        ? `“${other.english}” is “${other.ukrainian}”. Try again.`
        : value.trim() === ''
          ? 'Type the word in English first.'
          : explainTyped(value, question.word, 'Not quite. Check the spelling and try again.'),
    });
  };

  const skipListening = () => {
    const rest = queue.filter(({ step }) => step !== 'listen');
    if (rest.length > 0) setQueue(rest);
    else finish();
  };

  const shownSteps = STEPS.filter(
    ({ step }) => (step !== 'meet' || !isReview) && (step !== 'choose' || !isReview) && (step !== 'listen' || (canListen && group.listen))
  );
  const currentStep: Step = question?.step ?? 'meet';
  const listButtons = (
    <PracticeControls canPutOff={practice.canPutOff} onPutOff={practice.putOffCurrent} onKnow={practice.knowCurrent} />
  );

  return (
    <>
      <StepList steps={shownSteps} current={currentStep} />

      {!question ? (
        <>
          <MixUpMeet group={group} />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button takesEnter onClick={() => setQueue(questions.forLearning(canListen))}>Next: Choose</Button>
            {listButtons}
          </div>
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
              onChange={newValue => !isAnswered && setAnswer({ ...answer, value: newValue, hint: '' })}
              onSubmit={check}
              state={result === 'correct' ? 'correct' : hint ? 'wrong' : 'neutral'}
              action={isAnswered ? 'Next' : 'Check'}
            />
          ) : (
            <AnswerOptions
              layout={group.words.length > 3 ? 'grid' : 'row'}
              options={group.words.map(({ english }) => english)}
              answer={question.word.english}
              picked={picked}
              onPick={english =>
                settle({ picked: english, result: english === question.word.english ? 'correct' : 'wrong' })
              }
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

          <div className="flex h-12 items-center gap-2">
            {isAnswered ? (
              question.step !== 'write' && (
                <Button autoFocus onClick={next}>
                  Next
                </Button>
              )
            ) : (
              <div className="-ml-3 flex flex-wrap">
                {question.step === 'write' && (
                  <button
                    type="button"
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => settle({ value: '', hint: '', result: 'shown' })}
                    className="text-button"
                  >
                    Show answer
                  </button>
                )}
                {question.step === 'listen' && (
                  <button type="button" onClick={skipListening} className="text-button">
                    Can’t listen now
                  </button>
                )}
                {listButtons}
              </div>
            )}
          </div>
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
