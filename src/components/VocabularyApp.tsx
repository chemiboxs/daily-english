import React, { useContext, useEffect, useMemo } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useSound } from '../hooks/useSound';
import { explainTyped } from '../mistakes';
import { recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { useSavedTask } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { pickSentences } from '../sentences';
import { SentenceMode } from '../settings';
import { Word } from '../types/vocabulary';
import { acceptedAnswers, describeOtherAnswers, matchesAnswer } from '../utils/answer';
import { InputField } from './InputField';
import { LookupHint } from './LookupWords';
import { PracticeControls } from './PracticeControls';
import { SpeakButton } from './SpeakButton';
import { WordCard } from './WordCard';

interface VocabularyAppProps {
  word: Word;
  practice: PracticeActions;
  sentenceMode: SentenceMode;
  /** "word", "phrase" or "idiom" */
  itemName: string;
  /** The task is saved under it and stays when another tab is opened. Reviews have none. */
  taskKey?: string;
  /** A right answer waits for "Next", or not any more. */
  onRight?: (isRight: boolean) => void;
}

const NEW = {
  value: '',
  checked: 'no' as 'no' | 'empty' | 'wrong',
  isShown: false,
};

/** Chosen once per word, so nothing changes while the learner types or looks into another tab. */
const createTask = (word: Word) => ({ ...NEW, sentences: pickSentences(word) });

export const VocabularyApp: React.FC<VocabularyAppProps> = ({ word, practice, sentenceMode, itemName, taskKey, onRight }) => {
  // An answer that was copied must not count after a change to the gap
  const item = useMemo(() => [word, sentenceMode === 'full'], [word, sentenceMode]);
  const { task, change: setState, restart } = useSavedTask(taskKey, item, () => createTask(word));
  const { value, checked, isShown, sentences } = task;
  const isKnownAnswer = matchesAnswer(value, acceptedAnswers(word));
  // The gaps can need another form: "makes a plan" for "make a plan", "give chance" for "give someone a chance"
  const fitsSentence = matchesAnswer(value, sentences.flatMap(sentence => sentence.answers));
  const isCorrect = !isShown && (isKnownAnswer || fitsSentence);
  const isAnswered = isCorrect || isShown;
  const otherAnswers = isAnswered ? describeOtherAnswers(word, !isShown && isKnownAnswer ? value : word.english) : '';

  const play = useSound();
  useEffect(() => {
    if (isCorrect) play('right');
    // Only when the answer becomes right
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCorrect]);

  // An answer that stands in the sentence is only copied
  const copy = sentenceMode === 'full' && sentences.length > 0 ? practice.copyCurrent : undefined;

  const counts = isCorrect && !copy;
  useEffect(() => {
    onRight?.(counts);
    return () => onRight?.(false);
    // The function is only a setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts, word.id]);

  const entry = useContext(EntryContext);
  const save = usePending(
    isAnswered
      ? () => {
          restart();
          if (isShown) practice.postponeCurrent();
          else (copy ?? practice.learnCurrent)();
        }
      : undefined
  );
  const submit = () => {
    if (isAnswered) {
      play('next');
      save();
    } else {
      const isEmpty = value.trim() === '';
      if (!isEmpty) play('wrong');
      if (!isEmpty && entry) recordWrong(entry);
      setState({ checked: isEmpty ? 'empty' : 'wrong' });
    }
  };

  const { putOffCurrent, knowCurrent } = practice;
  const leave = (action: (() => void) | undefined) =>
    action &&
    (() => {
      restart();
      action();
    });

  return (
    <>
      <WordCard
        word={word}
        sentences={sentences}
        sentenceMode={sentenceMode}
        answer={isShown ? 'shown' : isCorrect ? 'correct' : 'hidden'}
      />
      <div className="mt-3.5 md:mt-5">
        <InputField
          value={value}
          onChange={newValue => !isShown && setState({ value: newValue, checked: 'no' })}
          onSubmit={submit}
          state={isCorrect ? 'correct' : checked === 'wrong' ? 'wrong' : 'neutral'}
          action={isAnswered ? 'Next' : 'Check'}
        />
      </div>
      {/* The height is reserved, so that the buttons do not move when a message appears */}
      <div role="status" className="min-h-[52px] px-0.5 pt-2.5 font-semibold leading-snug">
        {isCorrect && <span className="text-ok-ink">Correct.</span>}
        {isCorrect && copy && <span className="font-medium"> Not marked as learned.</span>}
        {isCorrect && !isKnownAnswer && ` The ${itemName} is “${word.english}”.`}
        {isShown && `The answer is “${word.english}”. It will come up again.`}
        {otherAnswers && <span className="font-medium"> Also: {otherAnswers}</span>}
        {!isAnswered && checked === 'wrong' && (
          <span className="text-warn-ink">
            {explainTyped(value, word, 'Not quite. Check the spelling and try again.')}
          </span>
        )}
        {!isAnswered && checked === 'empty' && (
          <span className="text-warn-ink">Type the {itemName} in English first.</span>
        )}
      </div>
      <div className="-ml-3 flex flex-wrap gap-x-2">
        {isAnswered ? (
          // The answer alone, without its sentence
          <SpeakButton text={word.english} label={`Listen: ${word.english}`} className="-mr-1.5 ml-3 flex-1">
            {word.english}
          </SpeakButton>
        ) : (
          <PracticeControls
            canPutOff={practice.canPutOff}
            onShowAnswer={() => setState({ isShown: true, value: '', checked: 'no' })}
            onPutOff={leave(putOffCurrent)}
            onKnow={leave(knowCurrent)}
          />
        )}
      </div>
      <LookupHint />
    </>
  );
};
