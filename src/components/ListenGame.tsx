import React, { useEffect } from 'react';
import { EntryContext } from '../context/EntryContext';
import { Dictionary } from '../dictionaries';
import { useSound } from '../hooks/useSound';
import useSpeech from '../hooks/useSpeech';
import { useListenHint } from '../hooks/useShakeHint';
import { createListenOptions } from '../listening';
import { recordHeard, recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { GameProgress, gameKey, orderWords, useSavedRound } from '../progress/savedRound';
import { Word } from '../types/vocabulary';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { SpeakButton } from './SpeakButton';
import { WithPrevious } from './WithPrevious';

interface ListenGameProps extends GameProgress {
  dictionary: Dictionary;
  words: Word[];
  /** "words", "idioms" */
  nouns: string;
  /** The button of the next exercise or list, at the end. */
  nextStep?: React.ReactNode;
  /** One more round. What was done stays done. */
  onRepeat: () => void;
  isRepeating: boolean;
  /** A right answer waits for "Next", or not any more. */
  onRight: (isRight: boolean) => void;
}

/** A word to hear and to pick from similar ones; for a phrase, its meaning. Only letters are learned here. */
export const ListenGame: React.FC<ListenGameProps> = ({ dictionary, words, nouns, nextStep, doneIds, metIds, markDone, onRepeat, isRepeating, onRight }) => {
  const isPhrase = dictionary.mode === 'phrases';
  const isLetter = dictionary.mode === 'letters';
  const ask = (done: string[], last: string[] = []) => {
    const [word] = orderWords(words, { doneIds: done, metIds }, last);
    const options = createListenOptions(word, dictionary, metIds ?? []);
    return { id: word.id, options: options.map(({ id, english, ukrainian, speech = english }) => ({ id, english, ukrainian, speech })), picked: '' };
  };
  const [stored, setRound] = useSavedRound(gameKey('listen', dictionary.name), words, () => ask(doneIds));
  const { speak } = useSpeech();
  const play = useSound();
  // Only what was chosen is asked
  const asked = words.filter(({ id }) => !metIds || metIds.includes(id));
  const total = asked.length;
  const done = asked.filter(({ id }) => doneIds.includes(id)).length;

  let round = stored;
  // Its answer was right, or it was marked with "I know it" in the word list
  if (done < total && (doneIds.includes(stored.id) || !asked.some(({ id }) => id === stored.id))) {
    round = ask(doneIds, [stored.id]);
    setRound(round);
  }
  const isRight = round.picked === round.id && !doneIds.includes(round.id);
  const save = usePending(isRight ? () => markDone(round.id) : undefined);
  useEffect(() => {
    onRight(isRight);
    return () => onRight(false);
    // The function is only a setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRight, round.id]);

  const flagsRef = useListenHint(done < total && !round.picked, [round.options.find(option => option.id === round.id)?.speech], `${round.id} ${doneIds.length}`);

  if (done === total) {
    return (
      <>
        <h2 className="mt-2 text-[28px] font-bold leading-tight">
          {total === 1 ? '1' : `All ${total}`} {total === 1 ? nouns.slice(0, -1) : nouns} done
        </h2>
        <div className="mt-6 flex flex-wrap gap-2.5">
          {nextStep}
          <Button
            variant="outline"
            onClick={() => {
              onRepeat();
              setRound(ask([]));
            }}
          >
            Again
          </Button>
        </div>
      </>
    );
  }

  const { id, options, picked } = round;
  const getText = (option: (typeof options)[number]) => (isPhrase ? option.ukrainian : option.english);
  const word = options.find(option => option.id === id)!;
  const pickedWord = options.find(option => option.id === picked);
  const mode = dictionary.mode;

  const moveOn = () => {
    // The last learned letter has its own sound
    play(isRight && done === total - 1 && !isLetter ? 'finished' : 'next');
    if (isRight) save();
    else setRound(ask(doneIds, [id]));
  };

  return (
    <EntryContext.Provider value={`${mode}:${id}`}>
      <WithPrevious
        dictionary={dictionary}
        currentId={id}
        count={`${isRepeating ? 'Again: ' : ''}${done + (isRight ? 1 : 0)} of ${total} done`}
        note={isLetter ? 'All letters of this list are asked.' : undefined}
      >
        <h2 className="mb-2 mt-3 text-[19px] font-bold">{isPhrase ? 'Listen. What does it mean?' : `Which ${isLetter ? 'letter' : 'word'} do you hear?`}</h2>
        <div className="-ml-3 mb-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onMouseDown={e => e.preventDefault()}
            onClick={() => speak(word.speech, { lang: 'en-US', rate: 0.9, isSlow: true, onHeard: () => recordHeard(`${mode}:${id}`) })}
            className="text-button"
          >
            Play slowly
          </button>
          <span ref={flagsRef} className="shrink-0">
            <SpeakButton text={word.speech} label={`Listen to the ${isPhrase ? 'phrase' : isLetter ? 'letter' : 'word'}`} isLarge className="-mr-2" />
          </span>
        </div>
        <AnswerOptions
          layout={isPhrase ? 'column' : isLetter ? 'letters' : 'grid'}
          lang={isPhrase ? 'uk' : undefined}
          options={options.map(getText)}
          answer={getText(word)}
          picked={pickedWord ? getText(pickedWord) : ''}
          onPick={text => {
            const option = options.find(item => getText(item) === text)!;
            play(option.id === id ? 'right' : 'wrong');
            if (option.id !== id) recordWrong(`${mode}:${id}`, true);
            setRound({ ...round, picked: option.id });
          }}
        />
        <div role="status" className="min-h-[132px] pt-3 leading-snug">
          {pickedWord && (
            <>
              <p className={`font-semibold ${isRight ? 'text-ok-ink' : 'text-warn-ink'}`}>
                {isRight ? 'Correct.' : 'Not quite. It will come up again.'}
              </p>
              {(isRight ? [word] : [word, pickedWord]).map(item => (
                <div key={item.id} className="flex min-h-11 items-center justify-between gap-2">
                  <p className="min-w-0">
                    <span className="font-bold">{item.english}</span> — <span lang="uk">{item.ukrainian}</span>
                  </p>
                  {!isRight && (
                    <EntryContext.Provider value={`${mode}:${item.id}`}>
                      <SpeakButton text={item.speech} label={`Listen: ${item.english}`} className="-mr-1.5" />
                    </EntryContext.Provider>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
        <div className="h-12">
          {pickedWord && (
            <Button autoFocus onClick={moveOn}>
              Next
            </Button>
          )}
        </div>
      </WithPrevious>
    </EntryContext.Provider>
  );
};
