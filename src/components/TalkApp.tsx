import React, { useContext } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useSound } from '../hooks/useSound';
import { explainTyped } from '../mistakes';
import { markHelped } from '../progress/difficult';
import { recordAnswered, recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { stepsKey, useSteps } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { TalkQuestion, createAgain, createForLearning, createForReview, getReplyParts, getTalkAnswers } from '../talks';
import { TalkSet } from '../types/vocabulary';
import { matchesAnswer } from '../utils/answer';
import { RESULT_SOUNDS } from '../utils/sounds';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { GroupLearned, useGroupRounds } from './GroupLearned';
import { InputField } from './InputField';
import { LookupHint, LookupWords } from './LookupWords';
import { SentenceBuilder } from './SentenceBuilder';
import { PracticeControls } from './PracticeControls';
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
  // Empty until the learner has met the expressions. A review starts with the questions
  const { queue, setQueue, answer, setAnswer, isMissed, isShown, setMissed } = useSteps<TalkQuestion>(
    isReview ? undefined : stepsKey('talk', set.id),
    set,
    () => (isReview ? createForReview(set) : [])
  );
  const entry = useContext(EntryContext);
  const play = useSound();

  const question = queue[0] as TalkQuestion | undefined;
  const { value, picked, result, hint } = answer;
  const isAnswered = result !== null;

  const settle = (change: Partial<typeof answer>) => {
    setAnswer({ ...answer, hint: '', ...change });
    if (change.result) play(RESULT_SOUNDS[change.result]);
    if (change.result === 'wrong' && entry) recordWrong(entry);
    // It is practiced even if the last step is never reached
    if (change.result === 'correct') recordAnswered('talk', set.id);
    if (change.result !== 'correct') setMissed(change.result === 'shown');
  };

  const reject = (message: string) => {
    play('wrong');
    if (entry) recordWrong(entry);
    setAnswer({ ...answer, hint: message });
  };

  const finish = () => {
    if (isReview && isMissed) return practice.postponeCurrent(isShown);
    // A new set is learned even with mistakes, because missed expressions come up again until they are right
    if (!isReview && isShown) markHelped('talk', set.id, true, true);
    practice.learnCurrent();
  };
  // The last answer counts even without "Next"
  const save = usePending(result === 'correct' && queue.length === 1 ? finish : undefined);

  const next = () => {
    if (!question) return;
    play('next');
    const rest = queue.slice(1);
    // A missed expression comes up again at the end of the same step
    if (result !== 'correct') {
      const later = rest.findIndex(({ step }) => step !== question.step);
      rest.splice(later === -1 ? rest.length : later, 0, createAgain(question));
    }
    if (rest.length > 0) setQueue(rest);
    else save();
  };

  const check = () => {
    if (!question || isAnswered) return next();
    if (matchesAnswer(value.replace(/[.!?]+\s*$/, ''), getTalkAnswers(question.talk.english)))
      return settle({ result: 'correct' });
    if (value.trim() === '') return setAnswer({ ...answer, hint: 'Type the expression in English first.' });
    reject(explainTyped(value.replace(/[.!?]+\s*$/, ''), question.talk, 'Not quite. Check the spelling and try again.'));
  };

  const listButtons = (
    <PracticeControls canPutOff={practice.canPutOff} onPutOff={practice.putOffCurrent} onKnow={practice.knowCurrent} />
  );

  if (!question) {
    return (
      <>
        <StepList steps={STEPS} current="meet" />
        <TalkMeet set={set} />
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button takesEnter onClick={() => setQueue(createForLearning(set))}>Next: Choose</Button>
          {listButtons}
        </div>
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
          onPick={option =>
            settle({
              picked: option,
              result: option === (kind === 'meaning' ? talk.meaning : reply) ? 'correct' : 'wrong',
            })
          }
        />
      )}
      {step === 'build' && (
        <SentenceBuilder
          key={`${talk.english} ${queue.length}`}
          words={options}
          sentence={reply}
          placed={answer.placed}
          isAnswered={isAnswered}
          onRight={() => settle({ result: 'correct' })}
          onWrong={() => reject('Not quite. Tap a word to take it back.')}
          onChange={placed => setAnswer(current => ({ ...current, placed, hint: '' }))}
        />
      )}
      {step === 'write' && (
        <InputField
          value={value}
          onChange={newValue => !isAnswered && setAnswer({ ...answer, value: newValue, hint: '' })}
          onSubmit={check}
          state={result === 'correct' ? 'correct' : hint ? 'wrong' : 'neutral'}
          action={isAnswered ? 'Next' : 'Check'}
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

      <div className="flex h-12 items-center gap-2">
        {isAnswered ? (
          step !== 'write' && (
            <Button autoFocus onClick={next}>
              Next
            </Button>
          )
        ) : (
          <div className="-ml-3 flex flex-wrap">
            {step !== 'choose' && (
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
