import React, { useState } from 'react';
import { Dictionary } from '../dictionaries';
import { getTargets } from '../games';
import { getRules } from '../modes';
import { REVIEW, useTimedList } from '../progress/activity';
import { ExerciseProgress, countDone, clearCopied, countRounds, getCopiedIds, getNextExercise, isDoneWithMet } from '../progress/exercises';
import { setKnown } from '../progress/known';
import { ReviewItem } from '../progress/review';
import { GameProgress, clearRound } from '../progress/savedRound';
import { Practice } from '../progress/usePractice';
import { getNoun } from '../sections';
import { EXERCISES, Exercise, MIN_PAIRS, Settings, asksOnlyMet, hasMeet } from '../settings';
import { Word } from '../types/vocabulary';
import { shuffle } from '../utils/shuffle';
import { BasketsGame, canSort } from './BasketsGame';
import { Button } from './Button';
import { CopyEnd } from './CopyEnd';
import { EntryPractice } from './EntryPractice';
import { LettersMeet } from './LettersMeet';
import { ListenGame } from './ListenGame';
import { MeetFirst } from './MeetFirst';
import { MeetScreen } from './MeetScreen';
import { PairsGame } from './PairsGame';
import { PracticeScreen } from './PracticeScreen';
import { ShadowApp } from './ShadowApp';

/** The games. They choose their words themselves. */
const renderGame = (
  dictionary: Dictionary,
  exercise: Exercise,
  knownIds: string[],
  nextStep: React.ReactNode,
  { doneIds, markDone, metIds, repeat, isRepeating, onRight }: GameProgress & { repeat: () => void; isRepeating: boolean; onRight: (isRight: boolean) => void }
) => {
  const progress = { doneIds, markDone, metIds };
  if (exercise === 'listen' && (dictionary.mode === 'words' || dictionary.mode === 'phrases' || dictionary.mode === 'letters')) {
    return (
      <ListenGame
        key={dictionary.name}
        {...progress}
        dictionary={dictionary}
        words={dictionary.items as Word[]}
        noun={getNoun(dictionary)}
        nextStep={nextStep}
        onRepeat={repeat}
        isRepeating={isRepeating}
        onRight={onRight}
      />
    );
  }
  if (exercise === 'pairs' && (dictionary.mode === 'words' || dictionary.mode === 'phrases')) {
    return <PairsGame key={dictionary.name} {...progress} name={dictionary.name} mode={dictionary.mode} words={dictionary.items} nextStep={nextStep} />;
  }
  if (exercise === 'baskets' && dictionary.mode === 'prepositions' && canSort(dictionary.items)) {
    return <BasketsGame key={dictionary.name} {...progress} name={dictionary.name} groups={dictionary.items} knownIds={knownIds} />;
  }
  return undefined;
};

interface PracticePageProps {
  dictionary: Dictionary;
  practice: Practice;
  /** The exercise on the screen, and what was done in it. */
  exercise: Exercise;
  progress: ExerciseProgress;
  /** What may be asked now. */
  metIds: string[];
  settings: Settings;
  /** False while a window is open over the page: then no time is counted. */
  isCounted: boolean;
  /** Changes with a reset, so that no old round stays on the screen. */
  resets: number;
  /** The word that the search found in this list. */
  foundId?: string;
  foundTurn: number;
  next?: Dictionary;
  nextLabel?: string;
  back: { label: string; onClick: () => void };
  onExercise: (exercise: Exercise) => void;
  onOpenNext: () => void;
  onOpenHome: () => void;
  onPracticeChosen: (items: ReviewItem[]) => void;
}

/** A list with its exercises: what is asked now, and what comes after it. */
export const PracticePage: React.FC<PracticePageProps> = ({
  dictionary,
  practice,
  exercise,
  progress,
  metIds,
  settings,
  isCounted,
  resets,
  foundId,
  foundTurn,
  next,
  nextLabel,
  back,
  onExercise,
  onOpenNext,
  onOpenHome,
  onPracticeChosen,
}) => {
  const { mode } = dictionary;
  const { words } = progress;
  const noun = getNoun(dictionary);
  /** A right answer on the screen that waits for "Next". */
  const [isRight, setIsRight] = useState(false);
  const isMeeting = exercise === 'meet';
  const startMeeting = () => {
    clearRound('meet', dictionary.name);
    onExercise('meet');
  };
  const isAnswerShown = settings.sentenceMode === 'full';
  const nextExercise = getNextExercise(dictionary, exercise, metIds, isAnswerShown);
  /** Leads from one exercise to the next, so that the learner need not choose. */
  const openNextExercise = () => {
    if (!nextExercise) return;
    clearRound('meet', dictionary.name);
    // A new round of pairs begins with what was chosen last
    if (nextExercise.value === 'pairs') clearRound('pairs', dictionary.name);
    onExercise(nextExercise.value);
  };
  const markDone = (id: string) => {
    progress.markDone(id);
    // Letters are not written, so picking the right one is how they are learned.
    if (mode === 'letters' && exercise === 'listen') practice.learn(id);
    if (dictionary.mode === 'shadowing') {
      const { done, total } = countRounds(dictionary);
      if (done === total) practice.learn(id);
    }
  };
  const fresh = dictionary.ids.length - metIds.length - practice.knownIds.length;
  const isAllClosed = practice.learnedIds.length + practice.knownIds.length === dictionary.ids.length;
  /** The next exercise, then new entries, then the next list. */
  const nextStep = nextExercise ? (
    <Button takesEnter onClick={openNextExercise}>Next: {nextExercise.label}</Button>
  ) : asksOnlyMet(mode) && fresh > 0 && !isMeeting ? (
    <Button takesEnter onClick={startMeeting}>Choose new {noun}s</Button>
  ) : (
    isAllClosed && next && <Button takesEnter onClick={onOpenNext}>{nextLabel}</Button>
  );
  const isDone = isDoneWithMet(dictionary, exercise, metIds);
  const rounds = dictionary.mode === 'shadowing' ? countRounds(dictionary) : undefined;
  const practiceAgain = () => {
    onPracticeChosen(shuffle(practice.learnedIds).map(id => ({ dictionary, id })));
  };
  // Nothing is left to ask: the list is finished with what the learner knew before
  const hasNothing = asksOnlyMet(mode) && metIds.length === 0 && isAllClosed && !isMeeting;
  const game =
    hasNothing ? undefined : isMeeting && dictionary.mode === 'letters' ? (
      <LettersMeet
        letters={dictionary.items}
        onPractice={() => {
          progress.markMet(dictionary.ids);
          onExercise('listen');
        }}
      />
    ) : dictionary.mode === 'shadowing' ? (
      <ShadowApp
        key={dictionary.name}
        text={dictionary.items[0]}
        round={exercise}
        onRound={onExercise}
        onDone={() => markDone(dictionary.items[0].id)}
        unfinished={rounds && rounds.done < rounds.total ? rounds.next : undefined}
        next={next}
        onOpenNext={onOpenNext}
      />
    ) : isMeeting && hasMeet(mode) ? (
      <MeetScreen
        key={`${dictionary.name} ${foundTurn}`}
        firstId={foundId}
        dictionary={dictionary}
        noun={noun}
        metIds={metIds}
        knownIds={practice.knownIds}
        onMeet={progress.markDone}
        onKnow={practice.know}
        onUndo={(id, isKnown) => {
          if (!isKnown) return progress.unmarkDone(id);
          setKnown(dictionary.name, id, false);
          practice.refresh();
        }}
        nextStep={nextStep}
      />
    ) : (
      renderGame(dictionary, exercise, practice.knownIds, isDone ? nextStep : undefined, {
        ...progress,
        onRight: setIsRight,
        markDone,
        metIds: asksOnlyMet(mode) ? metIds : undefined,
      })
    );
  // An exercise asks only what was met
  const isNew = metIds.length < (exercise === 'pairs' ? MIN_PAIRS : 1);
  // Pairs have rounds with an end of their own
  const isRound = exercise === 'pairs';
  /** The chosen ones that this exercise can ask. */
  const asked = getTargets(dictionary, exercise).filter(id => metIds.includes(id)).length;
  const meetFirst = asksOnlyMet(mode) && !isMeeting && fresh > 0 && (isNew || (isDone && !isRound && !progress.isRepeating)) && (
    <MeetFirst noun={noun} met={metIds.length} fresh={fresh} isDone={!isNew} asked={asked} onRepeat={exercise === 'type' ? practiceAgain : progress.repeat} onMeet={startMeeting} nextStep={nextExercise && nextStep} />
  );
  /** "Write" with the answer shown: every chosen entry once, and then it is over, though nothing is learned. */
  const toCopy = metIds.filter(id => !practice.learnedIds.includes(id));
  const copiedIds = getCopiedIds(dictionary.name);
  const copied = { done: toCopy.filter(id => copiedIds.includes(id)).length, total: toCopy.length };
  const copyEnd = exercise === 'type' && getRules(mode).isTyped && isAnswerShown && copied.total > 0 && copied.done === copied.total && (
    <CopyEnd
      noun={noun}
      total={copied.total}
      onHide={() => settings.setSentenceMode('gap')}
      onMeet={fresh > 0 ? startMeeting : undefined}
      next={fresh === 0 && next && nextLabel ? { label: nextLabel, onClick: onOpenNext } : undefined}
      onRepeat={() => {
        clearCopied(dictionary.name);
        practice.refresh();
      }}
    />
  );
  const answered = isRight && !progress.isRepeating ? 1 : 0;
  // Each exercise with its own bar. A list without them has one bar in the header
  const exercises =
    dictionary.mode === 'prepositions' && !canSort(dictionary.items)
      ? undefined
      : EXERCISES[mode]?.map(tab => {
          const bar = countDone(dictionary, tab.value);
          const isUsed = exercise === tab.value;
          // Nothing is left to ask in a list that was known
          const isFull = bar.total === 0 && isAllClosed;
          const { length } = dictionary.ids;
          return {
            ...tab,
            progress: isFull ? { done: length, total: length } : { ...bar, done: bar.done + (isUsed ? answered : 0) },
          };
        });
  const getTimedList = () => {
    if (mode === 'letters') return dictionary.name;
    if (copyEnd || meetFirst || words?.isCompleted || (practice.isCompleted && !words && !game) || hasNothing) return undefined;
    return (game && !isMeeting) || isAllClosed ? REVIEW : dictionary.name;
  };
  useTimedList(isCounted ? getTimedList() : undefined);

  return (
    <PracticeScreen
      key={resets}
      dictionary={dictionary}
      practice={practice}
      noun={noun}
      next={next}
      onOpenNext={onOpenNext}
      nextLabel={nextLabel}
      onOpenHome={onOpenHome}
      back={back}
      exercise={exercise}
      onExercise={onExercise}
      exercises={exercises}
      words={hasNothing ? undefined : words}
      onPracticeAgain={practiceAgain}
      onRepeat={progress.repeat}
      isRepeating={progress.isRepeating}
      answered={isRight ? 1 : 0}
      nextStep={nextStep}
      leftExercise={nextExercise && <Button variant="outline" onClick={openNextExercise}>{nextExercise.label}</Button>}
      met={asksOnlyMet(mode) ? metIds.length : undefined}
      sentenceMode={settings.sentenceMode}
      onSentenceMode={settings.setSentenceMode}
      copied={copied}
      game={game}
      meetFirst={copyEnd || meetFirst || undefined}
    >
      <EntryPractice
        dictionary={dictionary}
        id={words ? words.currentId : practice.currentId}
        practice={words ?? practice}
        sentenceMode={settings.sentenceMode}
        exercise={exercise}
        onRight={setIsRight}
      />
    </PracticeScreen>
  );
};
