import type React from 'react';
import type { AppHeader } from './components/AppHeader';
import type { AppState } from './hooks/useApp';
import { getPlace } from './sections';

/** The title of the page, and where "Back" leads. */
export const getHeader = (app: AppState): Omit<React.ComponentProps<typeof AppHeader>, 'onSearch' | 'onOpenSettings'> => {
  const { mode, dictionary, page, isMixing, isReviewing, review, section, topic, typing, topicFrom, wordsTitle, found, practiceBack } = app;
  const { setFound, setOpen, goHome, goUp, leaveReview } = app;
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
  if (page === 'topic' && topic) return { title: topic.title, section: 'Grammar', back: topicFrom === 'grammar-mixed' ? { label: 'Mixed practice', onClick: () => goUp('grammar-mixed') } : topicFrom === 'topics' ? app.toSearch : toGrammar };
  if (page === 'grammar-mixed') return { title: 'Mixed practice', section: 'Grammar', back: toGrammar };
  if (page === 'word-types') return { title: 'Word types', section: 'Grammar', back: { label: 'the screen before', onClick: app.leaveWordTypes } };
  if (page === 'topic-words' && app.wordTopic) return { title: app.wordTopic.name, section: 'Topics', back: app.toSearch };
  if (page === 'topics') return { title: 'Search', back: { label: 'the screen before', onClick: app.leaveSearch } };
  const toTyping = { label: 'Typing', onClick: () => goUp('typing') };
  if (page === 'typing-keys') return { title: 'Tricky keys', section: 'Typing', back: toTyping };
  if (page === 'typing-text' && typing.item) return { title: typing.item.title, section: `Typing · ${typing.item.book}`, back: toTyping };
  return {
    title: section?.title ?? (page === 'summary' ? 'Summary' : page === 'typing' ? 'Typing' : page === 'grammar' ? 'Grammar' : 'Daily Lingo'),
    back: page === 'home' ? undefined : { label: 'the home screen', onClick: () => goUp('home') },
  };
};
