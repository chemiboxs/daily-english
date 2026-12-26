import React, { useContext, useState } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useSound } from '../hooks/useSound';
import { recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { PracticeActions } from '../progress/usePractice';
import { Word } from '../types/vocabulary';
import { shuffle } from '../utils/shuffle';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { LookupWords } from './LookupWords';
import { SpeakButton } from './SpeakButton';

interface MeaningReviewProps {
  word: Word & { meaning: string };
  practice: PracticeActions;
}

/** One review of an idiom: what does it mean? There is no Ukrainian before the answer, because it would give it away. */
export const MeaningReview: React.FC<MeaningReviewProps> = ({ word, practice }) => {
  const [options] = useState(() => shuffle([word.meaning, ...(word.wrongMeanings ?? [])]));
  const [picked, setPicked] = useState('');
  const entry = useContext(EntryContext);
  const play = useSound();
  const isRight = picked === word.meaning;
  const save = usePending(picked ? () => (isRight ? practice.learnCurrent() : practice.postponeCurrent(false)) : undefined);
  const example = word.phrases?.[0];

  return (
    <>
      <p className="mt-4 text-[19px] font-bold">What does it mean?</p>
      <div className="mb-4 mt-1 flex items-center justify-between gap-2">
        <h1 className="min-w-0 break-words text-[30px] font-bold leading-[1.15] md:text-[38px]">{word.english}</h1>
        <SpeakButton text={word.english} label={`Listen: ${word.english}`} className="-mr-1.5" />
      </div>
      <AnswerOptions
        layout="column"
        options={options}
        answer={word.meaning}
        picked={picked}
        onPick={option => {
          setPicked(option);
          play(option === word.meaning ? 'right' : 'wrong');
          if (option !== word.meaning && entry) recordWrong(entry);
        }}
      />
      <div role="status" className="min-h-[104px] px-0.5 py-2.5 leading-snug">
        {picked && (
          <>
            <p className="font-semibold">
              {isRight ? (
                <span className="text-ok-ink">Correct.</span>
              ) : (
                <span className="text-warn-ink">Not this one. You will write it at the end.</span>
              )}{' '}
              <span lang="uk">{word.ukrainian}</span>
            </p>
            {example && (
              <p className="mt-1 flex items-center justify-between gap-2 text-muted">
                <span>
                  <LookupWords text={example} />
                </span>
                <SpeakButton text={example} label={`Listen: ${example}`} className="-mr-1.5" />
              </p>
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
