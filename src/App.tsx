import { useEffect, useState, useSyncExternalStore } from 'react';
import { AllWords } from './components/AllWords';
import { AppHeader } from './components/AppHeader';
import { describeBackup } from './components/BackupSection';
import { BasketsGame, canSort } from './components/BasketsGame';
import { BuildApp } from './components/BuildApp';
import { Button } from './components/Button';
import { ChoiceQuestion } from './components/ChoiceQuestion';
import { ClearSummaryDialog } from './components/ClearSummaryDialog';
import { ConfirmDialog } from './components/ConfirmDialog';
import { HomeScreen } from './components/HomeScreen';
import { IrregularVerbApp } from './components/IrregularVerbApp';
import { LettersMeet } from './components/LettersMeet';
import { LevelQuestion } from './components/LevelQuestion';
import { ListenGame } from './components/ListenGame';
import { MeaningReview } from './components/MeaningReview';
import { MeetFirst } from './components/MeetFirst';
import { MeetScreen } from './components/MeetScreen';
import { MixUpApp } from './components/MixUpApp';
import { MixScreen } from './components/MixScreen';
import { Notice } from './components/Notice';
import { PairsGame } from './components/PairsGame';
import { PracticeScreen } from './components/PracticeScreen';
import { PrepositionApp } from './components/PrepositionApp';
import { ResetDialog } from './components/ResetDialog';
import { ReviewScreen } from './components/ReviewScreen';
import { SectionScreen } from './components/SectionScreen';
import { SettingsPanel } from './components/SettingsPanel';
import { ShadowApp } from './components/ShadowApp';
import { TalkApp } from './components/TalkApp';
import { GrammarApp } from './components/GrammarApp';
import { GrammarMixed } from './components/GrammarMixed';
import { GrammarScreen } from './components/GrammarScreen';
import { TrickyKeysApp } from './components/TrickyKeysApp';
import { TypingApp } from './components/TypingApp';
import { NoKeyboard, TypingScreen } from './components/TypingScreen';
import { VerbChoiceApp } from './components/VerbChoiceApp';
import { VocabularyApp } from './components/VocabularyApp';
import { WeeklySummary } from './components/WeeklySummary';
import { WordsList } from './components/WordsList';
import { EntryContext } from './context/EntryContext';
import { Dictionary, dictionaries, findEntryId } from './dictionaries';
import { useDictionaries } from './hooks/useDictionaries';
import { Page, usePage } from './hooks/usePage';
import { useToday } from './hooks/useToday';
import { LevelChoice, StudyLevel, compareLevels } from './levels';
import { REVIEW, setTimedList } from './progress/activity';
import { Backup, restoreBackup } from './progress/backup';
import { setKnown } from './progress/known';
import { loadLevel, saveLevel } from './progress/level';
import { clearLastList, keepLastList, loadLastList, setShownList } from './progress/lastList';
import { savePending } from './progress/pending';
import { PracticeActions, usePractice } from './progress/usePractice';
import { countDone, countRounds, getEntryState, getNextExercise, getStartedIds, isDoneWithMet, useExerciseProgress, useMetIds } from './progress/exercises';
import { GameProgress, clearRound, gameKey } from './progress/savedRound';
import { clearMixDay } from './progress/mix';
import { useMix } from './progress/useMix';
import { GRAMMAR as GRAMMAR_TIME, TYPING } from './progress/history';
import { ReviewItem, clearReviewDay } from './progress/review';
import { clearGrammar, saveGrammarTab } from './progress/grammar';
import { canMixGrammar, clearMixedGrammar, dropFinishedMixed } from './progress/mixedGrammar';
import { clearTyping } from './progress/typing';
import { useReview } from './progress/useReview';
import { getTargets } from './games';
import { SECTIONS, getLevelLists, getNextList, getNoun, getPlace, getSection } from './sections';
import { EXERCISES, Exercise, MIN_PAIRS, SentenceMode, asksOnlyMet, hasMeet, loadListExercise, saveListExercise, useExercise, useSettings } from './settings';
import { GRAMMAR, getTopicLevel } from './grammar';
import { Word } from './types/vocabulary';
import { TYPING_TEXTS, hasKeyboard } from './typing';
import { shuffle } from './utils/shuffle';
import { isStorageWorking, onStorageChange, onStorageWorking, readStorage, writeStorage } from './utils/storage';

const NO_IDS: string[] = [];
const TYPING_TEXT_KEY = 'typingText';
const TYPING_KEYS_KEY = 'typingKeys';
const TOPIC_KEY = 'topic';

const renderEntry = (
  dictionary: Dictionary,
  id: string | null,
  practice: PracticeActions,
  sentenceMode: SentenceMode,
  exercise?: Exercise,
  isReview = false,
  asksMeaning = false,
  onRight?: (isRight: boolean) => void
) => {
  // A review goes through many lists; with one key the input stays, and so does the keyboard on phones
  const shownMode = isReview && sentenceMode === 'full' ? 'gap' : sentenceMode;
  // Another mode begins afresh: an answer that was copied must not count after a change to the gap
  const key = `${isReview ? 'review' : dictionary.name} ${shownMode === 'full'}`;
  const props = { practice, sentenceMode: shownMode, onRight, taskKey: isReview ? undefined : gameKey('type', dictionary.name) };
  if (dictionary.mode === 'irregular') {
    const verb = dictionary.items.find(item => item.id === id);
    if (verb && exercise === 'choose') return <VerbChoiceApp key={`${dictionary.name} choose`} verb={verb} practice={practice} taskKey={gameKey('choose', dictionary.name)} onRight={onRight} />;
    return verb && <IrregularVerbApp key={key} {...props} verb={verb} />;
  }
  if (dictionary.mode === 'mixups') {
    const group = dictionary.items.find(item => item.id === id);
    return group && <MixUpApp key={key} group={group} practice={practice} isReview={isReview} />;
  }
  if (dictionary.mode === 'prepositions') {
    const group = dictionary.items.find(item => item.id === id);
    return group && <PrepositionApp key={key} group={group} practice={practice} isReview={isReview} />;
  }
  if (dictionary.mode === 'talk') {
    const set = dictionary.items.find(item => item.id === id);
    return set && <TalkApp key={key} set={set} practice={practice} isReview={isReview} />;
  }
  if (dictionary.mode === 'letters' || dictionary.mode === 'shadowing') return undefined;
  const word = dictionary.items.find(item => item.id === id);
  if (asksMeaning && word?.meaning) {
    return <MeaningReview key={word.id} word={{ ...word, meaning: word.meaning }} practice={practice} />;
  }
  if (word && exercise === 'build') return <BuildApp key={`${dictionary.name} build`} word={word} practice={practice} taskKey={gameKey('build', dictionary.name)} onRight={onRight} />;
  return word && <VocabularyApp key={key} {...props} word={word} itemName={getNoun(dictionary)} />;
};

/** Games with the whole list. */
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
        nouns={`${getNoun(dictionary)}s`}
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

/** The current word, phrase, verb or mix-up. Listening is counted for it. */
const renderPractice = (...[dictionary, id, ...rest]: Parameters<typeof renderEntry>) => (
  <EntryContext.Provider value={id === null ? undefined : `${dictionary.mode}:${id}`}>
    {renderEntry(dictionary, id, ...rest)}
  </EntryContext.Provider>
);

/** The app is opened with "?clear-summary" at the end of the address. */
const isClearingSummary = () => new URLSearchParams(window.location.search).has('clear-summary');

function App() {
  const { mode, dictionary, next, select } = useDictionaries();
  const metIds = useMetIds(dictionary);
  const practice = usePractice(dictionary?.name ?? '', dictionary?.ids ?? NO_IDS, metIds);
  const review = useReview();
  const settings = useSettings();
  const { page: address, open: openPage, goUp, keepShown } = usePage((returned, shown, from) => {
    if (returned === 'practice' && shown !== dictionary?.name) {
      const list = dictionaries.find(({ name }) => name === shown);
      if (!list) return;
      selectList(list);
      setOpenedLevel(list.level);
    }
    if (returned === 'topic' && shown !== topicId) {
      showTopic(shown);
      setIsFromMixed(from === 'grammar-mixed');
    }
  });
  const mix = useMix(address === 'mix');
  useToday();
  const { exercise, setExercise: setModeExercise } = useExercise(mode);
  /** Every list remembers its exercise, so that "Continue" goes on where the learner was. */
  const setExercise = (value: Exercise, target = dictionary) => {
    setModeExercise(value, target?.mode);
    if (target) saveListExercise(target.name, value);
  };
  /** A right answer on the screen that waits for "Next". */
  const [isRight, setIsRight] = useState(false);
  const [notice, setNotice] = useState('');
  const isSaving = useSyncExternalStore(onStorageWorking, isStorageWorking);
  const [open, setOpen] = useState<'all' | 'list' | 'settings' | 'reset' | null>(null);
  /** Kept after a result was followed, so that the learner can go on with the others. */
  const [lastSearch, setLastSearch] = useState('');
  /** What the search opened last. */
  const [found, setFound] = useState<{ list: string; id?: string; turn: number }>({ list: '', turn: 0 });
  /** Changes with a reset, so that no old round stays on the screen. */
  const [resets, setResets] = useState(0);
  const exerciseProgress = useExerciseProgress(dictionary, exercise, practice, resets, metIds);
  const { words } = exerciseProgress;
  const [isClearing, setIsClearing] = useState(isClearingSummary);
  const [backup, setBackup] = useState<Backup | null>(null);
  /** Kept, so that the text is still there after the page is loaded again. */
  const [typingId, setTypingId] = useState(() => readStorage(TYPING_TEXT_KEY));
  /** The letters of the last practice of tricky keys, as "byp". */
  const [typingKeys, setTypingKeys] = useState(() => (readStorage(TYPING_KEYS_KEY) ?? '').replace(/[^a-z]/g, ''));

  const [topicId, setTopicId] = useState(() => readStorage(TOPIC_KEY));
  /** The topic was opened from mixed practice, so "Back" leads there. */
  const [isFromMixed, setIsFromMixed] = useState(false);

  useState(() => dictionary && getStartedIds(dictionary).length > 0 && keepLastList(dictionary.name));
  const lastName = loadLastList();
  const lastList = dictionaries.find(({ name }) => name === lastName);
  /** Undefined until a new learner has answered the question. */
  const [chosenLevel, setChosenLevel] = useState(loadLevel);
  const level = chosenLevel ?? 'A1';
  // It was changed in another tab
  useEffect(() => onStorageChange('studyLevel', () => setChosenLevel(loadLevel())), []);
  /** The level of the list or topic opened last: "Back" shows it there, and the chosen level stays. */
  const [openedLevel, setOpenedLevel] = useState<StudyLevel | undefined>(() => {
    const opened = GRAMMAR.find(({ id }) => id === topicId);
    return address === 'practice' ? dictionary?.level : address === 'topic' && opened ? getTopicLevel(opened) : undefined;
  });
  const shownLevel = level === 'All' ? level : openedLevel ?? level;
  const setLevel = (value: LevelChoice) => {
    setChosenLevel(value);
    saveLevel(value);
    setOpenedLevel(undefined);
  };
  const openSection = (id: Page) => {
    setOpenedLevel(undefined);
    openPage(id);
  };
  const firstList = getLevelLists('words', level)[0];

  // After the page is loaded again there is no review or mix to go on with
  const isGone =
    (address === 'review' && !review.isOpen) || (address === 'mix' && !mix.isOpen) || (address === 'practice' && !dictionary);
  const isReviewGone = isGone && address !== 'practice';
  useEffect(() => {
    if (isReviewGone) goUp('home');
    // Only when the page was loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const typingIndex = TYPING_TEXTS.findIndex(({ text }) => text.id === typingId);
  const hasNoTyping = (address === 'typing-text' && typingIndex < 0) || (address === 'typing-keys' && !typingKeys);
  const topic = GRAMMAR.find(({ id }) => id === topicId);
  const page: Page = isGone ? 'home' : hasNoTyping ? 'typing' : (address === 'topic' && !topic) || (address === 'grammar-mixed' && !canMixGrammar()) ? 'grammar' : address;
  const isTypingOpen = page === 'typing-text' || page === 'typing-keys';
  const isTyping = page === 'typing' || isTypingOpen;
  const typingNext = TYPING_TEXTS[typingIndex + 1];
  const isMixing = page === 'mix';
  const isReviewing = page === 'review';
  const section = SECTIONS.find(({ id }) => id === page);
  const noun = dictionary ? getNoun(dictionary) : 'word';
  /** "Idioms in this list" */
  const wordsTitle = `${noun[0].toUpperCase()}${noun.slice(1)}s in this list`;
  const close = () => setOpen(null);
  const goHome = () => {
    review.close();
    mix.close();
    goUp('home');
  };
  /** A round of "Practice again" leads back to its list or to the summary. */
  const leaveReview = () => {
    const from = window.history.state?.from;
    if (review.kind !== 'chosen' || (from !== 'practice' && from !== 'summary')) return goHome();
    review.close();
    goUp(from);
  };
  const practiceChosen = (items: ReviewItem[]) => {
    review.openChosen(items);
    close();
    openPage('review');
  };
  /** A new list begins with "New". */
  const selectList = (target: Dictionary) => {
    const last = loadListExercise(target.name, target.mode);
    // A text goes on with its next round
    if (target.mode === 'shadowing') setExercise(countRounds(target).next, target);
    else if (hasMeet(target.mode) && getStartedIds(target).length === 0) setExercise('meet', target);
    else if (last) setExercise(last, target);
    select(target.mode, target.name);
  };
  /** If the lists of the chosen level are finished, the home screen goes on to the next level too. */
  const followLevel = (from: Dictionary, to: Dictionary) => {
    if (from.level === level && compareLevels(to.level, level) > 0) setLevel(to.level);
  };
  const openNext = () => {
    if (!next || !dictionary) return;
    followLevel(dictionary, next);
    selectList(next);
    setOpenedLevel(next.level);
  };
  const getNextLabel = (from: Dictionary, to: Dictionary): string => {
    if (to.level === from.level) return `Next: “${to.title}”`;
    return compareLevels(to.level, from.level) > 0 ? `Go on to ${to.level}: “${to.title}”` : `Easier: ${to.level}, “${to.title}”`;
  };
  const nextLabel = next && dictionary && getNextLabel(dictionary, next);
  const openList = (target: Dictionary) => {
    selectList(target);
    setOpenedLevel(target.level);
    review.close();
    mix.close();
    close();
    openPage('practice', target.name);
  };
  /** From the search: a new word is the first card of "New", and any other is shown among the words of its list. */
  const openFound = (target: Dictionary, word?: string) => {
    openList(target);
    const id = word === undefined ? undefined : findEntryId(target, word);
    setFound(latest => ({ list: target.name, id, turn: latest.turn + 1 }));
    if (id === undefined) return;
    if (hasMeet(target.mode) && getEntryState(target, id) === 'new') {
      clearRound('meet', target.name);
      setExercise('meet', target);
    } else setOpen('list');
  };

  const openTypingText = (id: string) => {
    setTypingId(id);
    writeStorage(TYPING_TEXT_KEY, id);
    openPage('typing-text');
  };
  const openTypingKeys = (letters: string[]) => {
    setTypingKeys(letters.join(''));
    writeStorage(TYPING_KEYS_KEY, letters.join(''));
    openPage('typing-keys');
  };

  const showTopic = (id: string) => {
    const opened = GRAMMAR.find(topic => topic.id === id);
    setOpenedLevel(opened && getTopicLevel(opened));
    setTopicId(id);
    writeStorage(TOPIC_KEY, id);
  };
  const openTopic = (id: string) => {
    showTopic(id);
    setIsFromMixed(page === 'grammar-mixed' || (page === 'topic' && isFromMixed));
    review.close();
    mix.close();
    close();
    openPage('topic', id);
  };

  // Time counts while something is practiced or its word list is open, not in the settings
  const isPracticing =
    (page === 'practice' || page === 'topic' || page === 'grammar-mixed' || isTypingOpen || isReviewing || isMixing) && (open === null || open === 'list') && !backup && !isClearing;
  const isMeeting = exercise === 'meet';
  const startMeeting = () => {
    if (dictionary) clearRound('meet', dictionary.name);
    setExercise('meet');
  };
  const nextExercise = dictionary && getNextExercise(dictionary, exercise, metIds);
  /** Leads from one exercise to the next, so that the learner need not choose. */
  const openNextExercise = () => {
    if (!dictionary || !nextExercise) return;
    clearRound('meet', dictionary.name);
    // A new round of pairs begins with what was chosen last
    if (nextExercise.value === 'pairs') clearRound('pairs', dictionary.name);
    setExercise(nextExercise.value);
  };
  const markDone = (id: string) => {
    exerciseProgress.markDone(id);
    // Letters are not written, so picking the right one is how they are learned.
    if (mode === 'letters' && exercise === 'listen') practice.learn(id);
    if (dictionary?.mode === 'shadowing') {
      const { done, total } = countRounds(dictionary);
      if (done === total) practice.learn(id);
    }
  };
  const fresh = (dictionary?.ids.length ?? 0) - metIds.length - practice.knownIds.length;
  const isAllClosed = practice.learnedIds.length + practice.knownIds.length === dictionary?.ids.length;
  /** The next exercise, then new entries, then the next list. */
  const nextStep = nextExercise ? (
    <Button takesEnter onClick={openNextExercise}>Next: {nextExercise.label}</Button>
  ) : asksOnlyMet(mode) && fresh > 0 && !isMeeting ? (
    <Button takesEnter onClick={startMeeting}>Choose new {noun}s</Button>
  ) : (
    isAllClosed && next && <Button takesEnter onClick={openNext}>{nextLabel}</Button>
  );
  const isDone = dictionary !== undefined && isDoneWithMet(dictionary, exercise, metIds);
  const rounds = dictionary?.mode === 'shadowing' ? countRounds(dictionary) : undefined;
  const practiceAgain = () => {
    if (dictionary) practiceChosen(shuffle(practice.learnedIds).map(id => ({ dictionary, id })));
  };
  // Nothing is left to ask: the list is finished with what the learner knew before
  const hasNothing = asksOnlyMet(mode) && metIds.length === 0 && isAllClosed && !isMeeting;
  const game =
    hasNothing ? undefined : isMeeting && dictionary?.mode === 'letters' ? (
      <LettersMeet
        letters={dictionary.items}
        onPractice={() => {
          exerciseProgress.markMet(dictionary.ids);
          setExercise('listen');
        }}
      />
    ) : dictionary?.mode === 'shadowing' ? (
      <ShadowApp
        key={dictionary.name}
        text={dictionary.items[0]}
        round={exercise}
        onRound={setExercise}
        onDone={() => markDone(dictionary.items[0].id)}
        unfinished={rounds && rounds.done < rounds.total ? rounds.next : undefined}
        next={next}
        onOpenNext={openNext}
      />
    ) : isMeeting && dictionary && hasMeet(mode) ? (
      <MeetScreen
        key={`${dictionary.name} ${found.turn}`}
        firstId={found.list === dictionary.name ? found.id : undefined}
        dictionary={dictionary}
        noun={noun}
        metIds={metIds}
        knownIds={practice.knownIds}
        onMeet={exerciseProgress.markDone}
        onKnow={practice.know}
        onUndo={(id, isKnown) => {
          if (!isKnown) return exerciseProgress.unmarkDone(id);
          setKnown(dictionary.name, id, false);
          practice.refresh();
        }}
        nextStep={nextStep}
      />
    ) : (
      dictionary &&
      renderGame(dictionary, exercise, practice.knownIds, isDone ? nextStep : undefined, {
        ...exerciseProgress,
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
  const asked = dictionary ? getTargets(dictionary, exercise).filter(id => metIds.includes(id)).length : 0;
  const meetFirst = dictionary && asksOnlyMet(mode) && !isMeeting && fresh > 0 && (isNew || (isDone && !isRound && !exerciseProgress.isRepeating)) && (
    <MeetFirst noun={noun} met={metIds.length} fresh={fresh} isDone={!isNew} asked={asked} onRepeat={exercise === 'type' ? practiceAgain : exerciseProgress.repeat} onMeet={startMeeting} nextStep={nextExercise && nextStep} />
  );
  const answered = isRight && !exerciseProgress.isRepeating ? 1 : 0;
  // Each exercise with its own bar. A list without them has one bar in the header
  const exercises =
    page !== 'practice' || !dictionary || (dictionary.mode === 'prepositions' && !canSort(dictionary.items))
      ? undefined
      : EXERCISES[mode]?.map(tab => {
          const progress = countDone(dictionary, tab.value);
          const isUsed = exercise === tab.value;
          // Nothing is left to ask in a list that was known
          const isFull = progress.total === 0 && isAllClosed;
          const { length } = dictionary.ids;
          return {
            ...tab,
            progress: isFull ? { done: length, total: length } : { ...progress, done: progress.done + (isUsed ? answered : 0) },
          };
        });
  const practicedList = page === 'topic' || page === 'grammar-mixed'
    ? GRAMMAR_TIME
    : isTypingOpen
    ? TYPING
    : isReviewing
    ? review.current && REVIEW
    : isMixing
      ? mix.current && REVIEW
      : mode === 'letters'
        ? dictionary?.name
        : meetFirst || words?.isCompleted || (practice.isCompleted && !words && !game) || hasNothing
          ? undefined
          : (game && !isMeeting) || isAllClosed
            ? REVIEW
            : dictionary?.name;
  const shownList = page === 'practice' ? dictionary?.name : undefined;
  useEffect(() => setShownList(shownList), [shownList]);
  const shownItem = shownList ?? (page === 'topic' ? topic?.id : undefined);
  useEffect(() => {
    if (shownItem !== undefined) keepShown(shownItem);
    // The function is a new one each time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownItem, page]);
  const timedList = isPracticing ? practicedList : undefined;
  useEffect(() => setTimedList(timedList), [timedList]);

  return (
    <>
      {!isSaving && (
        <p role="alert" className="bar shrink-0 bg-bar px-5 py-2.5 text-center text-[15px] font-semibold text-on-bar">
          This browser can’t save your progress: its storage is blocked or full. Keep this page open, and save your progress to a file in Settings.
        </p>
      )}
      {isMixing ? (
        <>
          <AppHeader
            title="Daily mix"
            isReview
            back={{ label: 'the home screen', onClick: goHome }}
            onOpenSettings={() => setOpen('settings')}
          />
          <MixScreen mix={mix} onClose={goHome}>
            {mix.current?.kind === 'choose' && (
              <EntryContext.Provider value={`${mix.current.dictionary.mode}:${mix.current.id}`}>
                <ChoiceQuestion key={mix.step} question={mix.current} onNext={mix.answer} />
              </EntryContext.Provider>
            )}
            {mix.current?.kind === 'type' &&
              renderPractice(
                mix.current.dictionary,
                mix.current.id,
                mix,
                settings.sentenceMode,
                undefined,
                true,
                mix.current.asksMeaning
              )}
          </MixScreen>
        </>
      ) : isReviewing ? (
        <>
          <AppHeader
            title={review.kind === 'review' ? 'Today’s review' : review.kind === 'difficult' ? 'Tricky words' : 'Practice again'}
            isReview
            back={{ label: 'the screen before', onClick: leaveReview }}
            onOpenSettings={() => setOpen('settings')}
          />
          <ReviewScreen review={review} onClose={leaveReview}>
            {review.current &&
              renderPractice(
                review.current.dictionary,
                review.current.id,
                review,
                settings.sentenceMode,
                undefined,
                true,
                review.asksMeaning
              )}
          </ReviewScreen>
        </>
      ) : page === 'practice' && dictionary ? (
        <>
          <AppHeader
            title={dictionary.title}
            section={getPlace(dictionary)}
            back={{ label: getSection(dictionary).title, onClick: () => goUp(getSection(dictionary).id) }}
            // The words of a text are not a list, and the first round is without the text
            words={
              mode === 'shadowing'
                ? undefined
                : {
                    label: wordsTitle,
                    onOpen: () => {
                      setFound({ ...found, id: undefined });
                      setOpen('list');
                    },
                  }
            }
            onSearch={() => setOpen('all')}
            onOpenSettings={() => setOpen('settings')}
          />
          <PracticeScreen
            key={resets}
            dictionary={dictionary}
            practice={practice}
            noun={noun}
            next={next}
            onOpenNext={openNext}
            nextLabel={nextLabel}
            onOpenHome={goHome}
            back={{ label: getSection(dictionary).title, onClick: () => goUp(getSection(dictionary).id) }}
            exercise={exercise}
            onExercise={setExercise}
            exercises={exercises}
            words={hasNothing ? undefined : words}
            onPracticeAgain={practiceAgain}
            onRepeat={exerciseProgress.repeat}
            isRepeating={exerciseProgress.isRepeating}
            answered={isRight ? 1 : 0}
            nextStep={nextStep}
            leftExercise={nextExercise && <Button variant="outline" onClick={openNextExercise}>{nextExercise.label}</Button>}
            met={asksOnlyMet(mode) ? metIds.length : undefined}
            onHideAnswers={settings.sentenceMode === 'full' ? () => settings.setSentenceMode('gap') : undefined}
            game={game}
            meetFirst={meetFirst || undefined}
          >
            {renderPractice(
              dictionary,
              words ? words.currentId : practice.currentId,
              words ?? practice,
              settings.sentenceMode,
              exercise,
              false,
              false,
              setIsRight
            )}
          </PracticeScreen>
        </>
      ) : page === 'topic' && topic ? (
        <>
          <AppHeader
            title={topic.title}
            section="Grammar"
            back={isFromMixed ? { label: 'Mixed practice', onClick: () => goUp('grammar-mixed') } : { label: 'Grammar', onClick: () => goUp('grammar') }}
            onSearch={() => setOpen('all')}
            onOpenSettings={() => setOpen('settings')}
          />
          <GrammarApp key={`${topic.id} ${resets}`} topic={topic} onOpenTopic={openTopic} onOpenSection={openSection} onClose={() => goUp('grammar')} />
        </>
      ) : page === 'grammar-mixed' ? (
        <>
          <AppHeader
            title="Mixed practice"
            section="Grammar"
            back={{ label: 'Grammar', onClick: () => goUp('grammar') }}
            onSearch={() => setOpen('all')}
            onOpenSettings={() => setOpen('settings')}
          />
          <GrammarMixed
            key={resets}
            onOpenTopic={id => {
              saveGrammarTab(id, 'explanation');
              openTopic(id);
            }}
            onClose={() => goUp('grammar')}
          />
        </>
      ) : page === 'typing-keys' ? (
        <>
          <AppHeader
            title="Tricky keys"
            section="Typing"
            back={{ label: 'Typing', onClick: () => goUp('typing') }}
            onSearch={() => setOpen('all')}
            onOpenSettings={() => setOpen('settings')}
          />
          {hasKeyboard() ? <TrickyKeysApp key={`${typingKeys} ${resets}`} letters={[...typingKeys]} onClose={() => goUp('typing')} /> : <NoKeyboard />}
        </>
      ) : page === 'typing-text' ? (
        <>
          <AppHeader
            title={TYPING_TEXTS[typingIndex].title}
            section={`Typing · ${TYPING_TEXTS[typingIndex].book}`}
            back={{ label: 'Typing', onClick: () => goUp('typing') }}
            onSearch={() => setOpen('all')}
            onOpenSettings={() => setOpen('settings')}
          />
          {hasKeyboard() ? (
            <TypingApp
              key={`${typingId} ${resets}`}
              item={TYPING_TEXTS[typingIndex]}
              next={typingNext}
              onOpenNext={() => openTypingText(typingNext.text.id)}
              onPracticeKeys={openTypingKeys}
            />
          ) : (
            <NoKeyboard />
          )}
        </>
      ) : (
        <>
          <AppHeader
            title={section?.title ?? (page === 'summary' ? 'Summary' : page === 'typing' ? 'Typing' : page === 'grammar' ? 'Grammar' : 'Daily Lingo')}
            back={page === 'home' ? undefined : { label: 'the home screen', onClick: () => goUp('home') }}
            onSearch={() => setOpen('all')}
            onOpenSettings={() => setOpen('settings')}
          />
          {section ? (
            <SectionScreen key={section.id} id={section.id} level={shownLevel} chosenLevel={level} onLevel={setLevel} current={lastList} opened={dictionary} onOpen={openList} />
          ) : page === 'summary' ? (
            <WeeklySummary level={level} onOpenList={openList} onPractice={practiceChosen} />
          ) : page === 'grammar' ? (
            <GrammarScreen
              level={shownLevel}
              chosenLevel={level}
              onLevel={setLevel}
              currentId={topicId ?? undefined}
              onOpen={openTopic}
              onOpenMixed={() => {
                dropFinishedMixed();
                openPage('grammar-mixed');
              }}
            />
          ) : page === 'typing' ? (
            hasKeyboard() ? <TypingScreen currentId={typingId ?? undefined} onOpen={openTypingText} onPracticeKeys={openTypingKeys} /> : <NoKeyboard />
          ) : !chosenLevel ? (
            <LevelQuestion onChoose={setLevel} />
          ) : (
            <HomeScreen
              level={level}
              onLevel={setLevel}
              current={lastList ?? firstList}
              next={lastList && getNextList(lastList)}
              onContinue={target => {
                if (lastList) followLevel(lastList, target);
                openList(target);
              }}
              startedMix={mix.isStarted ? `Continue: ${mix.done} of ${mix.total} done` : undefined}
              onMix={() => {
                mix.start();
                openPage('mix');
              }}
              onReview={() => {
                review.openReview();
                openPage('review');
              }}
              onDifficult={() => {
                review.openDifficult();
                openPage('review');
              }}
              onOpenSection={openSection}
              onOpenGrammar={() => openSection('grammar')}
              onOpenTyping={() => openPage('typing')}
              onOpenSummary={() => openPage('summary')}
            />
          )}
        </>
      )}

      {open === 'list' && dictionary && (
        <WordsList
          dictionary={dictionary}
          title={wordsTitle}
          foundId={found.list === dictionary.name ? found.id : undefined}
          onChange={practice.refresh}
          onClose={close}
        />
      )}

      {open === 'all' && <AllWords lastSearch={lastSearch} onSearch={setLastSearch} onChange={practice.refresh} onOpenList={openFound} onOpenTopic={openTopic} onClose={close} />}

      {open === 'settings' && (
        <SettingsPanel
          settings={settings}
          onReset={() => setOpen('reset')}
          onOpenBackup={newBackup => {
            setBackup(newBackup);
            close();
          }}
          onClose={close}
        />
      )}

      {notice && <Notice text={notice} onEnd={() => setNotice('')} />}

      {isClearing && (
        <ClearSummaryDialog
          onClose={() => {
            setIsClearing(false);
            window.history.replaceState(null, '', window.location.pathname);
          }}
        />
      )}

      {backup && (
        <ConfirmDialog
          title="Restore progress?"
          message={`${describeBackup(backup)} This will be added to the progress on this device. Nothing learned here will be lost.`}
          confirmLabel="Restore"
          isDanger={false}
          onConfirm={() => {
            savePending();
            restoreBackup(backup);
            setChosenLevel(chosenLevel ?? loadLevel());
            practice.refresh();
            // A review that is open goes on
            if (!review.isOpen) review.refresh();
            setResets(resets + 1);
            setBackup(null);
            setNotice('Progress restored.');
          }}
          onCancel={() => setBackup(null)}
        />
      )}

      {open === 'reset' && (
        <ResetDialog
          dictionary={page === 'practice' ? dictionary : undefined}
          section={section?.id}
          extra={isTyping ? 'typing' : page === 'grammar' || page === 'grammar-mixed' || page === 'topic' ? 'grammar' : undefined}
          onReset={({ lists, extras, name, isAll }) => {
            // An answer on the screen is saved first, or it would come back after the reset
            savePending();
            if (extras.includes('typing')) clearTyping();
            if (extras.includes('grammar')) {
              clearGrammar();
              clearMixedGrammar();
            }
            practice.resetMany(lists);
            if (isAll) {
              clearReviewDay();
              clearMixDay();
              clearLastList();
            }
            // Its words may have just been reset
            review.close();
            mix.discard(lists);
            setResets(resets + 1);
            setNotice(`${name} ${!isAll && name.endsWith('s') ? 'were' : 'was'} reset.`);
            close();
          }}
          onCancel={close}
        />
      )}
    </>
  );
}

export default App;
