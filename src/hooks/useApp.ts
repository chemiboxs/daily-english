import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { OpenWindow } from '../components/AppDialogs';
import type { ResetOption } from '../components/ResetDialog';
import { NEW_SEARCH } from '../components/SearchScreen';
import { Dictionary, findEntryId, findList } from '../dictionaries';
import { findTopic, getTopicLevel } from '../grammar';
import { compareLevels } from '../levels';
import { REVIEW, useTimedList } from '../progress/activity';
import { Backup, restoreBackup } from '../progress/backup';
import { countRounds, getEntryState, getStartedIds, useExerciseProgress, useMetIds, useWriteIds } from '../progress/exercises';
import { clearGrammar } from '../progress/grammar';
import { GRAMMAR as GRAMMAR_TIME, TYPING } from '../progress/history';
import { clearLastList, keepLastList, loadLastList, setShownList } from '../progress/lastList';
import { clearMixDay } from '../progress/mix';
import { canMixGrammar, clearMixedGrammar } from '../progress/mixedGrammar';
import { savePending } from '../progress/pending';
import { ReviewItem, clearReviewDay } from '../progress/review';
import { clearRound } from '../progress/savedRound';
import { clearTyping } from '../progress/typing';
import { useMix } from '../progress/useMix';
import { usePractice } from '../progress/usePractice';
import { useReview } from '../progress/useReview';
import { SECTIONS, getLevelLists, getNoun, getSection } from '../sections';
import { Exercise, hasMeet, loadListExercise, saveListExercise, useExercise, useSettings } from '../settings';
import { isStorageWorking, onStorageWorking, readStorage, writeStorage } from '../utils/storage';
import { WordTopicId, findWordTopic } from '../wordTopics';
import { useDictionaries } from './useDictionaries';
import { useLevel } from './useLevel';
import { Page, usePage } from './usePage';
import { useToday } from './useToday';
import { useTypingChoice } from './useTypingChoice';

const NO_IDS: string[] = [];
const TOPIC_KEY = 'topic';
const WORD_TOPIC_KEY = 'wordTopic';

const isClearingSummary = () => new URLSearchParams(window.location.search).has('clear-summary');

/** What is on the screen, and everything that leads to another one. AppPage shows it, and appHeader.ts names it. */
export const useApp = () => {
  const { mode, dictionary, next, select } = useDictionaries();
  const metIds = useMetIds(dictionary);
  const settings = useSettings();
  const writeIds = useWriteIds(dictionary, metIds, settings.sentenceMode === 'full');
  const practice = usePractice(dictionary?.name ?? '', dictionary?.ids ?? NO_IDS, writeIds);
  const review = useReview();
  const { page: address, open: openPage, goUp, keepShown } = usePage((returned, shown, from) => {
    if (returned === 'practice') {
      setListFrom(from);
      setOpenedLevel(findList(shown)?.level);
    }
    if (returned === 'topic-words') setWordTopicId(shown);
    if (returned === 'practice' && shown !== dictionary?.name) {
      const list = findList(shown);
      if (!list) return;
      selectList(list);
    }
    if (returned === 'topic') {
      setTopicFrom(from);
      if (shown !== topicId) showTopic(shown);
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
  const typing = useTypingChoice();

  const [topicId, setTopicId] = useState(() => readStorage(TOPIC_KEY));
  /** Where the topic was opened: "Back" leads to mixed practice and to the search. */
  const [topicFrom, setTopicFrom] = useState<Page | undefined>(() => window.history.state?.from);

  /** What words are about, see wordTopics.ts. `topic` is one of Grammar. */
  const [wordTopicId, setWordTopicId] = useState(() => readStorage(WORD_TOPIC_KEY));
  const wordTopic = findWordTopic(wordTopicId);
  /** Where the list was opened: "Back" leads to the search and to the words of a topic. */
  const [listFrom, setListFrom] = useState<Page | undefined>(() => window.history.state?.from);
  /** Kept while the results of the search are followed. */
  const savedSearch = useRef(NEW_SEARCH);

  useState(() => dictionary && getStartedIds(dictionary).length > 0 && keepLastList(dictionary.name));
  const lastList = findList(loadLastList());
  const { chosenLevel, level, shownLevel, setLevel, setOpenedLevel, reloadLevel } = useLevel(() => {
    const opened = findTopic(topicId);
    return address === 'practice' ? dictionary?.level : address === 'topic' && opened ? getTopicLevel(opened) : undefined;
  });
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
  const hasNoTyping = (address === 'typing-text' && !typing.item) || (address === 'typing-keys' && !typing.keys);
  const topic = findTopic(topicId);
  const page: Page = isGone ? 'home' : hasNoTyping ? 'typing' : (address === 'topic' && !topic) || (address === 'grammar-mixed' && !canMixGrammar()) ? 'grammar' : address === 'topic-words' && !wordTopic ? 'topics' : address;
  const isTypingOpen = page === 'typing-text' || page === 'typing-keys';
  const isTyping = page === 'typing' || isTypingOpen;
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
    if (review.kind !== 'chosen' || (from !== 'practice' && from !== 'summary' && from !== 'topic-words')) return goHome();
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
    if (page !== 'practice') setListFrom(page);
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
    typing.chooseText(id);
    openPage('typing-text');
  };
  const openTypingKeys = (letters: string[]) => {
    typing.chooseKeys(letters);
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
    if (page !== 'topic') setTopicFrom(page);
    review.close();
    mix.close();
    close();
    openPage('topic', id);
  };

  const openSearch = () => {
    savedSearch.current = NEW_SEARCH;
    setOpenedLevel(undefined);
    openPage('topics');
  };
  /** To the page where the search was opened. */
  const leaveSearch = () => goUp(window.history.state?.from ?? 'home');
  const openWordTopic = (id: WordTopicId) => {
    setWordTopicId(id);
    writeStorage(WORD_TOPIC_KEY, id);
    openPage('topic-words', id);
  };

  // Time counts while something is practiced or its word list is open, not in the settings
  const isCounted = (open === null || open === 'list') && !backup && !isClearing;
  const getTimedList = () => {
    if (page === 'topic' || page === 'grammar-mixed' || page === 'word-types') return GRAMMAR_TIME;
    if (isTypingOpen) return TYPING;
    return (isReviewing && review.current) || (isMixing && mix.current) ? REVIEW : undefined;
  };
  // A list counts its own time, see PracticePage
  useTimedList(isCounted ? getTimedList() : undefined);
  const shownList = page === 'practice' ? dictionary?.name : undefined;
  useEffect(() => setShownList(shownList), [shownList]);
  const shownItem = shownList ?? (page === 'topic' ? topic?.id : page === 'topic-words' ? wordTopic?.id : undefined);
  useEffect(() => {
    if (shownItem !== undefined) keepShown(shownItem);
    // The function is a new one each time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownItem, page]);

  const restore = (chosen: Backup) => {
    savePending();
    restoreBackup(chosen);
    reloadLevel();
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
  /** From a word card back to the card, otherwise to Grammar. */
  const leaveWordTypes = () => {
    const from = window.history.state?.from;
    goUp(from === 'practice' || from === 'review' || from === 'mix' ? from : 'grammar');
  };
  const toSearch = { label: 'the search', onClick: () => goUp('topics') };
  const practiceBack = listFrom === 'topics' ? toSearch : listFrom === 'topic-words' && wordTopic ? { label: wordTopic.name, onClick: () => goUp('topic-words') } : dictionary && { label: getSection(dictionary).title, onClick: () => goUp(getSection(dictionary).id) };

  return {
    mode,
    dictionary,
    next,
    nextLabel,
    metIds,
    practice,
    review,
    mix,
    settings,
    exercise,
    setExercise,
    exerciseProgress,
    typing,
    level,
    chosenLevel,
    shownLevel,
    setLevel,
    lastList,
    firstList,
    page,
    isReviewing,
    isMixing,
    isTyping,
    section,
    topic,
    topicId,
    topicFrom,
    wordTopic,
    savedSearch,
    toSearch,
    wordsTitle,
    foundId,
    found,
    setFound,
    resets,
    open,
    setOpen,
    isCounted,
    isSaving,
    notice,
    setNotice,
    isClearing,
    setIsClearing,
    backup,
    setBackup,
    practiceBack,
    openPage,
    goUp,
    goHome,
    leaveReview,
    leaveWordTypes,
    practiceChosen,
    followLevel,
    openNext,
    openSection,
    openList,
    openFound,
    openTopic,
    openWordTopic,
    openSearch,
    leaveSearch,
    openTypingText,
    openTypingKeys,
    restore,
    reset,
  };
};

export type AppState = ReturnType<typeof useApp>;
