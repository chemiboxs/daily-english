import React, { useState } from 'react';
import { Dictionary } from '../dictionaries';
import { getRules } from '../modes';
import { ExerciseWords } from '../progress/exercises';
import { AGAIN_LIMIT } from '../progress/review';
import { countOf, getSection } from '../sections';
import { Practice } from '../progress/usePractice';
import { Exercise, ExerciseOption, SENTENCE_MODES, SentenceMode } from '../settings';
import { Button } from './Button';
import { PracticeFrame } from './PracticeFrame';
import { ProgressLine } from './ProgressLine';
import { Segmented } from './Segmented';
import { Select } from './Select';
import { WithPrevious } from './WithPrevious';

interface PracticeScreenProps {
  dictionary: Dictionary;
  practice: Practice;
  /** One entry: "word", "idiom" or "verb". */
  noun: string;
  /** The dictionary after this one, offered when this one is finished. */
  next?: Dictionary;
  onOpenNext: () => void;
  /** "Next: …", or "Go on to A2: …". */
  nextLabel?: string;
  /** The home screen, to choose another section. */
  onOpenHome: () => void;
  /** Back to the lists of the section, when no list is left. */
  back: { label: string; onClick: () => void };
  /** Asks learned entries again without changing the progress. */
  onPracticeAgain: () => void;
  /** The button of the next exercise that has something to ask. */
  nextStep?: React.ReactNode;
  /** An exercise of a finished list that still has something to do. */
  leftExercise?: React.ReactNode;
  /** How many were chosen in "New". Missing if the list has none: then the whole list is asked. */
  met?: number;
  /** The sentences in "Write". If they show the answer, nothing is marked as learned. */
  sentenceMode: SentenceMode;
  onSentenceMode: (mode: SentenceMode) => void;
  /** The round in "Write" with the answer shown. */
  copied: { done: number; total: number };
  exercise: Exercise;
  onExercise: (exercise: Exercise) => void;
  /** Missing if there is only one way to practice the list. */
  exercises?: readonly (ExerciseOption & { progress: { done: number; total: number } })[];
  /** The words of an exercise with an order of its own: a sentence to build, or a form to choose. */
  words?: ExerciseWords;
  /** One more round of a finished exercise. What was done stays done. */
  onRepeat: () => void;
  isRepeating: boolean;
  /** 1 while a right answer waits for "Next": it counts already. */
  answered: number;
  /** Everything that chooses its entries itself: "New", "Listen", pairs, baskets and the texts. They need no word that is still to learn, so they are there for a finished list too. */
  game?: React.ReactNode;
  /** Shown when only new entries are left: they are met first. */
  meetFirst?: React.ReactNode;
  children: React.ReactNode;
}

/** Frame shared by all practice modes: the counters, and what to do next when a dictionary is finished. */
export const PracticeScreen: React.FC<PracticeScreenProps> = ({
  dictionary,
  practice,
  noun,
  next,
  onOpenNext,
  nextLabel,
  onOpenHome,
  back,
  onPracticeAgain,
  nextStep,
  leftExercise,
  met,
  sentenceMode,
  onSentenceMode,
  copied,
  exercise,
  onExercise,
  exercises,
  words,
  onRepeat,
  isRepeating,
  answered,
  game,
  meetFirst,
  children,
}) => {
  const isWriting = getRules(dictionary.mode).isTyped;
  const isAnswerShown = isWriting && sentenceMode === 'full';
  /** The entry on the screen when the sentences were changed: the explanation stays until the next one. */
  const [changedAt, setChangedAt] = useState<string | null>(null);
  const help = changedAt !== null && changedAt === practice.currentId ? SENTENCE_MODES.find(({ value }) => value === sentenceMode)?.help : undefined;
  const total = dictionary.ids.length;
  const learned = practice.learnedIds.length;
  const known = practice.knownIds.length;
  // The next list is of another level only if nothing of this one is left
  const isLevelDone = !next || next.level !== dictionary.level;
  const left = total - learned - known;
  const counts = [`${learned} learned`, known > 0 && `${known} known`, `${countOf(left, noun)} left`].filter(Boolean).join(' · ');

  return (
    <PracticeFrame isWide={getRules(dictionary.mode).isWide}>
      {exercises && (
        <div className="mb-4 typing:hidden">
          <Segmented label="Exercise" value={exercise} onChange={onExercise} options={exercises} isRaised />
        </div>
      )}
      {meetFirst ?? game ?? (words ? (
        words.isCompleted ? (
          <>
            <h2 className="text-[34px] font-bold leading-[1.15] md:text-[44px]">
              {countOf(words.total, noun)} done
            </h2>
            <p className="mb-7 mt-3.5 text-[19px] text-muted">{counts}</p>
            <div className="flex flex-wrap gap-2.5">
              {nextStep}
              <Button variant="outline" onClick={onRepeat}>
                Again
              </Button>
            </div>
          </>
        ) : (
          <>
            <WithPrevious
              key={`${dictionary.name} ${exercise}`}
              dictionary={dictionary}
              currentId={words.currentId}
              onChange={practice.refresh}
              count={`${isRepeating ? 'Again: ' : ''}${words.done + answered} of ${words.total} done`}
            >
              {children}
            </WithPrevious>
          </>
        )
      ) : practice.isCompleted ? (
        <>
          <h2 className="text-[34px] font-bold leading-[1.15] md:text-[44px]">
            {isLevelDone && dictionary.mode !== 'shadowing' ? `${dictionary.level} ${getSection(dictionary).title.toLowerCase()} done` : 'List finished'}
          </h2>
          <p className="mb-7 mt-3.5 text-[19px] text-muted">
            {learned} learned{known > 0 && ` · ${known} known`}.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button takesEnter onClick={next ? onOpenNext : back.onClick}>{next ? nextLabel : `Back to ${back.label}`}</Button>
            {leftExercise}
            {learned > 0 && (
              <Button onClick={onPracticeAgain} variant="outline">
                Practice {learned > AGAIN_LIMIT && `${AGAIN_LIMIT} `}again
              </Button>
            )}
            {isLevelDone && (
              <Button onClick={onOpenHome} variant="outline">
                Other sections
              </Button>
            )}
          </div>
        </>
      ) : (
        <WithPrevious
          key={`${dictionary.name} ${exercise}`}
          dictionary={dictionary}
          currentId={practice.currentId}
          onChange={practice.refresh}
          count={isAnswerShown ? `${copied.done} of ${copied.total} practiced` : met === undefined ? counts : `${learned + answered} of ${met} done`}
          note={
            help ?? (isWriting && !isAnswerShown ? `Type ${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun} correctly and it counts as learned.` : undefined)
          }
          side={
            isWriting && (
              <label className="flex items-center gap-2 text-[15px] font-medium text-muted">
                <span className="sr-only md:not-sr-only">Sentence</span>
                <Select
                  id="sentence-mode"
                  isSmall
                  value={sentenceMode}
                  onChange={value => {
                    onSentenceMode(value as SentenceMode);
                    setChangedAt(practice.currentId);
                  }}
                  options={SENTENCE_MODES}
                />
              </label>
            )
          }
        >
          {/* The tabs have bars of their own */}
          {!exercises && <ProgressLine done={learned + known} total={total} className="mt-1.5" />}
          {isAnswerShown && (
            <p className="mt-2.5 rounded-xl bg-warn px-3 py-2 text-[15px] font-semibold text-warn-ink">Practice with the answer · progress doesn’t change</p>
          )}
          {children}
        </WithPrevious>
      ))}
    </PracticeFrame>
  );
};
