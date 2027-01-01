import React, { useContext, useRef, useState } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useSound } from '../hooks/useSound';
import { PrepositionQuestion, PrepositionStep, createQuestions } from '../prepositions';
import { markHelped } from '../progress/difficult';
import { recordAnswered, recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { stepsKey, useSteps } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { PrepositionGroup } from '../types/vocabulary';
import { describeWrong, matchesAnswer } from '../utils/answer';
import { RESULT_SOUNDS } from '../utils/sounds';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { GroupLearned, useGroupRounds } from './GroupLearned';
import { InputField } from './InputField';
import { LookupHint, LookupWords } from './LookupWords';
import { MixUpMeet } from './MixUpMeet';
import { SentenceBuilder, describeWrongOrder } from './SentenceBuilder';
import { PracticeControls } from './PracticeControls';
import { SentenceText } from './SentenceText';
import { SpeakButton } from './SpeakButton';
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
  // Empty until the learner has met the words. A review starts with the questions
  const { queue, setQueue, answer, setAnswer, isMissed, isShown, setMissed } = useSteps<PrepositionQuestion>(
    isReview ? undefined : stepsKey('prepositions', group.id),
    group,
    () => (isReview ? questions.forReview() : [])
  );
  const entry = useContext(EntryContext);
  const play = useSound();
  const flagsRef = useRef<HTMLSpanElement>(null);

  const question = queue[0] as PrepositionQuestion | undefined;
  const { value, picked, result, hint } = answer;
  const isAnswered = result !== null;

  const settle = (change: Partial<typeof answer>) => {
    setAnswer({ ...answer, hint: '', ...change });
    if (change.result) play(RESULT_SOUNDS[change.result]);
    if (change.result === 'wrong' && entry) recordWrong(entry);
    // It is practiced even if the last step is never reached
    if (change.result === 'correct') recordAnswered('prepositions', group.id);
    if (change.result !== 'correct') setMissed(change.result === 'shown');
  };

  const reject = (message: string) => {
    play('wrong');
    if (entry) recordWrong(entry);
    setAnswer({ ...answer, hint: message });
  };

  const finish = () => {
    if (isReview && isMissed) return practice.postponeCurrent(isShown);
    // A new group is learned even with mistakes, because missed words come up again until they are right
    if (!isReview && isShown) markHelped('prepositions', group.id, true, true);
    practice.learnCurrent();
  };
  // The last answer counts even without "Next"
  const save = usePending(result === 'correct' && queue.length === 1 ? finish : undefined);

  const next = () => {
    if (!question) return;
    play('next');
    const rest = queue.slice(1);
    // A missed word comes up again at the end of the same step
    if (result !== 'correct') {
      const later = rest.findIndex(({ step }) => step !== question.step);
      rest.splice(later === -1 ? rest.length : later, 0, questions.createAgain(question));
    }
    if (rest.length > 0) setQueue(rest);
    else save();
  };

  const check = () => {
    if (!question || question.step === 'fact' || isAnswered) return next();
    if (matchesAnswer(value, [question.word.english])) return settle({ result: 'correct' });
    if (value.trim() === '') return setAnswer({ ...answer, hint: 'Type the missing word first.' });
    reject(describeWrong(value, 'Not quite. Try again.'));
  };

  const listButtons = (
    <PracticeControls canPutOff={practice.canPutOff} onPutOff={practice.putOffCurrent} onKnow={practice.knowCurrent} />
  );

  if (!question) {
    return (
      <>
        <StepList steps={STEPS} current="meet" />
        <MixUpMeet group={group} />
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button takesEnter onClick={() => setQueue(questions.forLearning())}>Next: Choose</Button>
          {listButtons}
        </div>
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
            <span className="-mr-1.5 h-11 w-[84px] flex-none" />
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
          onPick={option =>
            settle({ picked: option, result: (option === 'True') === question.fact.isTrue ? 'correct' : 'wrong' })
          }
        />
      )}
      {question.step === 'choose' && (
        <AnswerOptions
          layout="row"
          options={names}
          answer={question.word.english}
          picked={picked}
          onPick={option => settle({ picked: option, result: option === question.word.english ? 'correct' : 'wrong' })}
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
          onRight={() => settle({ result: 'correct' })}
          onWrong={rightWords => reject(describeWrongOrder(rightWords))}
          onChange={placed => setAnswer(current => ({ ...current, placed, hint: '' }))}
        />
      )}
      {question.step === 'write' && (
        <InputField
          value={value}
          onChange={newValue => !isAnswered && setAnswer({ ...answer, value: newValue, hint: '' })}
          onSubmit={check}
          state={result === 'correct' ? 'correct' : hint ? 'wrong' : 'neutral'}
          action={isAnswered ? 'Next' : 'Check'}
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

      <div className="flex h-12 items-center gap-2">
        {isAnswered ? (
          step !== 'write' && (
            <Button autoFocus onClick={next}>
              Next
            </Button>
          )
        ) : (
          <div className="-ml-3 flex flex-wrap">
            {(step === 'build' || step === 'write') && (
              <button
                type="button"
                onMouseDown={e => e.preventDefault()}
                onClick={() => settle({ value: '', result: 'shown' })}
                className="text-button"
              >
                Show answer
              </button>
            )}
            {listButtons}
          </div>
        )}
      </div>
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
