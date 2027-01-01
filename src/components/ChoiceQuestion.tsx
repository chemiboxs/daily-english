import React, { useContext, useState } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useSound } from '../hooks/useSound';
import { recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { ChooseQuestion } from '../progress/mix';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { SentenceText } from './SentenceText';
import { SpeakButton } from './SpeakButton';

/** Longer answers stand below each other. */
const ROW_LENGTH = 9;

/** One question of the daily mix with answers to tap. */
export const ChoiceQuestion: React.FC<{ question: ChooseQuestion; onNext: (isRight: boolean) => void }> = ({
  question,
  onNext,
}) => {
  const { title, situation, ukrainian, parts, options, answer, speech, dictionary } = question;
  const [picked, setPicked] = useState('');
  const pickedWord = dictionary.mode === 'words' || dictionary.mode === 'phrases' ? dictionary.items.find(({ english }) => english === picked) : undefined;
  // For a word: what the wrong one means
  const tip = question.tip ?? (pickedWord && `“${pickedWord.english}” — ${pickedWord.ukrainian}.`);
  const entry = useContext(EntryContext);
  const play = useSound();
  const isRight = picked === answer;
  const save = usePending(picked ? () => onNext(isRight) : undefined);
  const isShort = options.length <= 4 && options.every(option => option.length <= ROW_LENGTH);

  return (
    <>
      <h2 className="mb-2 mt-4 text-[19px] font-bold">{title}</h2>
      <div className="mb-4 flex min-h-[88px] items-start justify-between gap-2">
        <div className="min-w-0">
          {situation && <p className="mb-1.5 text-muted">{situation}</p>}
          {ukrainian && (
            <p lang="uk" className="break-words text-[30px] font-bold leading-[1.15] md:text-[38px]">
              {ukrainian}
            </p>
          )}
          {parts && (
            <p className="text-[22px] leading-normal [text-wrap:pretty] md:text-[25px]">
              <SentenceText parts={parts} mode="gap" answer={!picked ? 'hidden' : isRight ? 'correct' : 'shown'} />
            </p>
          )}
        </div>
        {/* Before the answer the voice would give it away. Its place is kept, so that the text does not move */}
        {picked ? <SpeakButton text={speech} label={`Listen: ${speech}`} className="-mr-1.5" /> : <span className="-mr-1.5 h-11 w-[84px] flex-none" />}
      </div>
      <AnswerOptions
        layout={!isShort ? 'column' : options.length > 3 ? 'grid' : 'row'}
        options={options}
        answer={answer}
        picked={picked}
        onPick={option => {
          setPicked(option);
          play(option === answer ? 'right' : 'wrong');
          if (option !== answer && entry) recordWrong(entry, true);
        }}
      />
      <div role="status" className="min-h-[72px] px-0.5 pt-2.5 font-semibold leading-snug">
        {picked && isRight && <span className="text-ok-ink">Correct.</span>}
        {picked && !isRight && (
          <>
            <span className="text-warn-ink">Not quite. It will come up again. </span>
            {tip && (
              <span lang="uk" className="font-medium">
                {tip}
              </span>
            )}
          </>
        )}
      </div>
      <div className="h-12">
        {picked && (
          <Button
            autoFocus
            onClick={() => {
              play('next');
              save();
            }}
          >
            Next
          </Button>
        )}
      </div>
    </>
  );
};
