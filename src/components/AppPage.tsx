import React from 'react';
import { EntryContext } from '../context/EntryContext';
import type { AppState } from '../hooks/useApp';
import { saveGrammarTab } from '../progress/grammar';
import { dropFinishedMixed } from '../progress/mixedGrammar';
import { getNextList } from '../sections';
import { hasKeyboard } from '../typing';
import { ChoiceQuestion } from './ChoiceQuestion';
import { EntryPractice } from './EntryPractice';
import { GrammarApp } from './GrammarApp';
import { GrammarMixed } from './GrammarMixed';
import { GrammarScreen } from './GrammarScreen';
import { HomeScreen } from './HomeScreen';
import { LevelQuestion } from './LevelQuestion';
import { MixScreen } from './MixScreen';
import { PracticePage } from './PracticePage';
import { ReviewScreen } from './ReviewScreen';
import { SectionScreen } from './SectionScreen';
import { TrickyKeysApp } from './TrickyKeysApp';
import { TypingApp } from './TypingApp';
import { NoKeyboard, TypingScreen } from './TypingScreen';
import { WeeklySummary } from './WeeklySummary';

/** The screen for the page in the address. */
export const AppPage: React.FC<{ app: AppState }> = ({ app }) => {
  const {
    dictionary, next, nextLabel, metIds, practice, review, mix, settings, exercise, setExercise, exerciseProgress, typing,
    level, chosenLevel, shownLevel, setLevel, lastList, firstList, page, isReviewing, isMixing, isTyping, section, topic,
    topicId, foundId, found, resets, isCounted, practiceBack, openPage, goUp, goHome, leaveReview, practiceChosen, followLevel,
    openNext, openSection, openList, openTopic, openTypingText, openTypingKeys,
  } = app;

  return isMixing ? (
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
    <TrickyKeysApp key={`${typing.keys} ${resets}`} letters={[...typing.keys]} onClose={() => goUp('typing')} />
  ) : page === 'typing-text' && typing.item ? (
    <TypingApp
      key={`${typing.id} ${resets}`}
      item={typing.item}
      next={typing.next}
      onOpenNext={() => typing.next && openTypingText(typing.next.text.id)}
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
    <TypingScreen currentId={typing.id ?? undefined} onOpen={openTypingText} onPracticeKeys={openTypingKeys} />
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
  );
};
