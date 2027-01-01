import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AppDialogs, OpenWindow } from './components/AppDialogs';
import { AppHeader } from './components/AppHeader';
import { ChoiceQuestion } from './components/ChoiceQuestion';
import { ClearSummaryDialog } from './components/ClearSummaryDialog';
import { EntryPractice } from './components/EntryPractice';
import { GrammarApp } from './components/GrammarApp';
import { GrammarMixed } from './components/GrammarMixed';
import { GrammarScreen } from './components/GrammarScreen';
import { HomeScreen } from './components/HomeScreen';
import { LevelQuestion } from './components/LevelQuestion';
import { MixScreen } from './components/MixScreen';
import { Notice } from './components/Notice';
import { PracticePage } from './components/PracticePage';
import { ResetOption } from './components/ResetDialog';
import { ReviewScreen } from './components/ReviewScreen';
import { SectionScreen } from './components/SectionScreen';
import { TrickyKeysApp } from './components/TrickyKeysApp';
import { TypingApp } from './components/TypingApp';
import { NoKeyboard, TypingScreen } from './components/TypingScreen';
import { WeeklySummary } from './components/WeeklySummary';
import { EntryContext } from './context/EntryContext';
import { Dictionary, findEntryId, findList } from './dictionaries';
import { findTopic, getTopicLevel } from './grammar';
import { useDictionaries } from './hooks/useDictionaries';
import { Page, usePage } from './hooks/usePage';
import { useToday } from './hooks/useToday';
import { LevelChoice, StudyLevel, compareLevels } from './levels';
import { REVIEW, useTimedList } from './progress/activity';
import { Backup, restoreBackup } from './progress/backup';
import { countRounds, getEntryState, getStartedIds, useExerciseProgress, useMetIds } from './progress/exercises';
import { clearGrammar, saveGrammarTab } from './progress/grammar';
import { GRAMMAR as GRAMMAR_TIME, TYPING } from './progress/history';
import { clearLastList, keepLastList, loadLastList, setShownList } from './progress/lastList';
import { loadLevel, saveLevel } from './progress/level';
import { clearMixDay } from './progress/mix';
import { canMixGrammar, clearMixedGrammar, dropFinishedMixed } from './progress/mixedGrammar';
import { savePending } from './progress/pending';
import { ReviewItem, clearReviewDay } from './progress/review';
import { clearRound } from './progress/savedRound';
import { clearTyping } from './progress/typing';
import { useMix } from './progress/useMix';
import { usePractice } from './progress/usePractice';
import { useReview } from './progress/useReview';
import { SECTIONS, getLevelLists, getNextList, getNoun, getPlace, getSection } from './sections';
import { Exercise, hasMeet, loadListExercise, saveListExercise, useExercise, useSettings } from './settings';
import { TYPING_TEXTS, hasKeyboard } from './typing';
import { isStorageWorking, onStorageChange, onStorageWorking, readStorage, writeStorage } from './utils/storage';

const NO_IDS: string[] = [];
const TYPING_TEXT_KEY = 'typingText';
const TYPING_KEYS_KEY = 'typingKeys';
const TOPIC_KEY = 'topic';

const isClearingSummary = () => new URLSearchParams(window.location.search).has('clear-summary');

function App() {
  const { mode, dictionary, next, select } = useDictionaries();
  const metIds = useMetIds(dictionary);
  const practice = usePractice(dictionary?.name ?? '', dictionary?.ids ?? NO_IDS, metIds);
  const review = useReview();
  const settings = useSettings();
  const { page: address, open: openPage, goUp, keepShown } = usePage((returned, shown, from) => {
    if (returned === 'practice' && shown !== dictionary?.name) {
      const list = findList(shown);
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
  const [notice, setNotice] = useState('');
  const isSaving = useSyncExternalStore(onStorageWorking, isStorageWorking);
  const [open, setOpen] = useState<OpenWindow>(null);
  /** What the search opened last. */
  const [found, setFound] = useState<{ list: string; id?: string; turn: number }>({ list: '', turn: 0 });
  /** Changes with a reset, so that no old round stays on the screen. */
  const [resets, setResets] = useState(0);
  const exerciseProgress = useExerciseProgress(dictionary, exercise, practice, resets, metIds);
  const [isClearing, setIsClearing] = useState(isClearingSummary);
  const [backup, setBackup] = useState<Backup | null>(null);
  /** Kept, so that the text is still there after the page is loaded again. */
  const [typingId, setTypingId] = useState(() => readStorage(TYPING_TEXT_KEY));
  /** The letters of the last practice of tricky keys, as "byp". */
  const [typingKeys, setTypingKeys] = useState(() => (readStorage(TYPING_KEYS_KEY) ?? '').replace(/[^a-z]/g, ''));

  const [topicId, setTopicId] = useState(() => readStorage(TOPIC_KEY));
  /** The topic was opened from mixed practice, so "Back" leads there. */
  const [isFromMixed, setIsFromMixed] = useState(() => window.history.state?.from === 'grammar-mixed');

  useState(() => dictionary && getStartedIds(dictionary).length > 0 && keepLastList(dictionary.name));
  const lastList = findList(loadLastList());
  /** Undefined until a new learner has answered the question. */
  const [chosenLevel, setChosenLevel] = useState(loadLevel);
  const level = chosenLevel ?? 'A1';
  // It was changed in another tab
  useEffect(() => onStorageChange('studyLevel', () => setChosenLevel(loadLevel())), []);
  /** The level of the list or topic opened last: "Back" shows it there, and the chosen level stays. */
  const [openedLevel, setOpenedLevel] = useState<StudyLevel | undefined>(() => {
    const opened = findTopic(topicId);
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
  const topic = findTopic(topicId);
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
  /** What the search found in this list. */
  const foundId = dictionary && found.list === dictionary.name ? found.id : undefined;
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
    const opened = findTopic(id);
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
  const isCounted = (open === null || open === 'list') && !backup && !isClearing;
  const getTimedList = () => {
    if (page === 'topic' || page === 'grammar-mixed') return GRAMMAR_TIME;
    if (isTypingOpen) return TYPING;
    return (isReviewing && review.current) || (isMixing && mix.current) ? REVIEW : undefined;
  };
  // A list counts its own time, see PracticePage
  useTimedList(isCounted ? getTimedList() : undefined);
  const shownList = page === 'practice' ? dictionary?.name : undefined;
  useEffect(() => setShownList(shownList), [shownList]);
  const shownItem = shownList ?? (page === 'topic' ? topic?.id : undefined);
  useEffect(() => {
    if (shownItem !== undefined) keepShown(shownItem);
    // The function is a new one each time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownItem, page]);

  const restore = (chosen: Backup) => {
    savePending();
    restoreBackup(chosen);
    setChosenLevel(chosenLevel ?? loadLevel());
    practice.refresh();
    setResets(resets + 1);
    setBackup(null);
    setNotice('Progress restored.');
  };
  const reset = ({ lists, extras, name, isAll }: ResetOption) => {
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
  };

  const practiceBack = dictionary && { label: getSection(dictionary).title, onClick: () => goUp(getSection(dictionary).id) };
  const getHeader = (): Omit<React.ComponentProps<typeof AppHeader>, 'onSearch' | 'onOpenSettings'> => {
    if (isMixing) return { title: 'Daily mix', isReview: true, back: { label: 'the home screen', onClick: goHome } };
    if (isReviewing) {
      const title = review.kind === 'review' ? 'Today’s review' : review.kind === 'difficult' ? 'Tricky words' : 'Practice again';
      return { title, isReview: true, back: { label: 'the screen before', onClick: leaveReview } };
    }
    if (page === 'practice' && dictionary) {
      const openWords = () => {
        setFound({ ...found, id: undefined });
        setOpen('list');
      };
      return {
        title: dictionary.title,
        section: getPlace(dictionary),
        back: practiceBack,
        // The words of a text are not a list, and the first round is without the text
        words: mode === 'shadowing' ? undefined : { label: wordsTitle, onOpen: openWords },
      };
    }
    const toGrammar = { label: 'Grammar', onClick: () => goUp('grammar') };
    if (page === 'topic' && topic) return { title: topic.title, section: 'Grammar', back: isFromMixed ? { label: 'Mixed practice', onClick: () => goUp('grammar-mixed') } : toGrammar };
    if (page === 'grammar-mixed') return { title: 'Mixed practice', section: 'Grammar', back: toGrammar };
    const toTyping = { label: 'Typing', onClick: () => goUp('typing') };
    if (page === 'typing-keys') return { title: 'Tricky keys', section: 'Typing', back: toTyping };
    if (page === 'typing-text') return { title: TYPING_TEXTS[typingIndex].title, section: `Typing · ${TYPING_TEXTS[typingIndex].book}`, back: toTyping };
    return {
      title: section?.title ?? (page === 'summary' ? 'Summary' : page === 'typing' ? 'Typing' : page === 'grammar' ? 'Grammar' : 'Daily Lingo'),
      back: page === 'home' ? undefined : { label: 'the home screen', onClick: () => goUp('home') },
    };
  };

  return (
    <>
      {!isSaving && (
        <p role="alert" className="bar shrink-0 bg-bar px-5 py-2.5 text-center text-[15px] font-semibold text-on-bar">
          This browser can’t save your progress: its storage is blocked or full. Keep this page open, and save your progress to a file in Settings.
        </p>
      )}
      {/* A review has no search: it would give the answers away */}
      <AppHeader {...getHeader()} onSearch={isMixing || isReviewing ? undefined : () => setOpen('all')} onOpenSettings={() => setOpen('settings')} />
      {isMixing ? (
        <MixScreen mix={mix} onClose={goHome}>
          {mix.current?.kind === 'choose' && (
            <EntryContext.Provider value={`${mix.current.dictionary.mode}:${mix.current.id}`}>
              <ChoiceQuestion key={mix.step} question={mix.current} onNext={mix.answer} />
            </EntryContext.Provider>
          )}
          {mix.current?.kind === 'type' && (
            <EntryPractice dictionary={mix.current.dictionary} id={mix.current.id} practice={mix} sentenceMode={settings.sentenceMode} isReview asksMeaning={mix.current.asksMeaning} />
          )}
        </MixScreen>
      ) : isReviewing ? (
        <ReviewScreen review={review} onClose={leaveReview}>
          {review.current && (
            <EntryPractice dictionary={review.current.dictionary} id={review.current.id} practice={review} sentenceMode={settings.sentenceMode} isReview asksMeaning={review.asksMeaning} />
          )}
        </ReviewScreen>
      ) : page === 'practice' && dictionary && practiceBack ? (
        <PracticePage
          dictionary={dictionary}
          practice={practice}
          exercise={exercise}
          progress={exerciseProgress}
          metIds={metIds}
          settings={settings}
          isCounted={isCounted}
          resets={resets}
          foundId={foundId}
          foundTurn={found.turn}
          next={next}
          nextLabel={nextLabel}
          back={practiceBack}
          onExercise={setExercise}
          onOpenNext={openNext}
          onOpenHome={goHome}
          onPracticeChosen={practiceChosen}
        />
      ) : page === 'topic' && topic ? (
        <GrammarApp key={`${topic.id} ${resets}`} topic={topic} onOpenTopic={openTopic} onOpenSection={openSection} onClose={() => goUp('grammar')} />
      ) : page === 'grammar-mixed' ? (
        <GrammarMixed
          key={resets}
          onOpenTopic={id => {
            saveGrammarTab(id, 'explanation');
            openTopic(id);
          }}
          onClose={() => goUp('grammar')}
        />
      ) : isTyping && !hasKeyboard() ? (
        <NoKeyboard />
      ) : page === 'typing-keys' ? (
        <TrickyKeysApp key={`${typingKeys} ${resets}`} letters={[...typingKeys]} onClose={() => goUp('typing')} />
      ) : page === 'typing-text' ? (
        <TypingApp
          key={`${typingId} ${resets}`}
          item={TYPING_TEXTS[typingIndex]}
          next={typingNext}
          onOpenNext={() => openTypingText(typingNext.text.id)}
          onPracticeKeys={openTypingKeys}
        />
      ) : section ? (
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
        <TypingScreen currentId={typingId ?? undefined} onOpen={openTypingText} onPracticeKeys={openTypingKeys} />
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

      <AppDialogs
        open={open}
        onOpen={setOpen}
        dictionary={dictionary}
        wordsTitle={wordsTitle}
        foundId={foundId}
        settings={settings}
        onChange={practice.refresh}
        onOpenList={openFound}
        onOpenTopic={openTopic}
        shown={{
          dictionary: page === 'practice' ? dictionary : undefined,
          section: section?.id,
          extra: isTyping ? 'typing' : page === 'grammar' || page === 'grammar-mixed' || page === 'topic' ? 'grammar' : undefined,
        }}
        onReset={reset}
        backup={backup}
        onBackup={setBackup}
        onRestore={restore}
      />

      {notice && <Notice text={notice} onEnd={() => setNotice('')} />}

      {isClearing && (
        <ClearSummaryDialog
          onClose={() => {
            setIsClearing(false);
            window.history.replaceState(null, '', window.location.pathname);
          }}
        />
      )}
    </>
  );
}

export default App;
