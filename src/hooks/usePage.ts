import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SECTIONS, SectionId } from '../sections';
import { whenHistoryIsReady } from './useBackToClose';

const OTHER_PAGES = ['practice', 'review', 'mix', 'summary', 'typing', 'typing-text', 'typing-keys', 'grammar', 'grammar-mixed', 'topic', 'word-types', 'topics', 'topic-words'] as const;

/** "home", a section with its lists, or the screen with the questions. "typing" has the texts, "typing-text" one of them, "typing-keys" the practice of tricky keys. "grammar" has the list, "topic" one of them, "grammar-mixed" questions from several, "word-types" what a noun or a verb is. "topics" has the search and what words are about, "topic-words" the words of one topic. */
export type Page = 'home' | SectionId | (typeof OTHER_PAGES)[number];

const readPage = (): Page => {
  const name = window.location.hash.slice(1);
  return OTHER_PAGES.find(page => page === name) ?? SECTIONS.find(({ id }) => id === name)?.id ?? 'home';
};

const toUrl = (page: Page) =>
  page === 'home' ? window.location.pathname + window.location.search : `#${page}`;

/** A list or topic that the search opened over another one is the same page a second time. */
const readCopy = (): number => window.history.state?.copy ?? 0;

/**
 * The page is kept in the address, so the Back button of the browser and of the phone works too. The step in the history
 * also has the list or topic (`shown`): `onReturn` gets it when the learner comes back to it.
 */
export const usePage = (onReturn: (page: Page, shown: string, from?: Page) => void) => {
  const [{ page, copy }, setPlace] = useState(() => ({ page: readPage(), copy: readCopy() }));
  const latest = useRef(onReturn);
  useEffect(() => {
    latest.current = onReturn;
  });

  useEffect(() => {
    const handle = () => {
      const { shown, from } = window.history.state ?? {};
      setPlace({ page: readPage(), copy: readCopy() });
      if (typeof shown === 'string') latest.current(readPage(), shown, from);
    };
    window.addEventListener('popstate', handle);
    return () => window.removeEventListener('popstate', handle);
  }, []);

  // A page that is opened begins at its top. "Back" leads to the place where the learner was
  const places = useRef<Record<string, number>>({});
  const place = `${page} ${copy}`;
  useLayoutEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    root.scrollTo(0, places.current[place] ?? 0);
    const remember = () => {
      places.current[place] = root.scrollTop;
    };
    root.addEventListener('scroll', remember);
    return () => root.removeEventListener('scroll', remember);
  }, [place]);

  return {
    page,
    /** `shown` is the list or topic, if the page has one. */
    open: (next: Page, shown?: string) => {
      // Only the search leads from a list to another one that is no next step: "Back" returns to the first
      const isSame = next === page;
      if (isSame && !window.history.state?.isWindow) return;
      const nextCopy = isSame ? copy + 1 : 0;
      delete places.current[`${next} ${nextCopy}`];
      setPlace({ page: next, copy: nextCopy });
      whenHistoryIsReady(() => {
        // An open window has a step of its own, and the new page takes its place
        const change = window.history.state?.isWindow ? 'replaceState' : 'pushState';
        window.history[change]({ from: page, copy: nextCopy, shown }, '', toUrl(next));
      });
    },
    /** Keeps the list or topic on the screen in the step of the history. */
    keepShown: (shown: string) =>
      whenHistoryIsReady(() => {
        if (window.history.state?.shown !== shown) window.history.replaceState({ ...window.history.state, shown }, '');
      }),
    /** One level up. It steps back if the learner came from there, so the history does not grow in circles. */
    goUp: (target: Page) => {
      setPlace({ page: target, copy: 0 });
      whenHistoryIsReady(() => {
        if (window.history.state?.from === target) window.history.back();
        else window.history.replaceState(null, '', toUrl(target));
      });
    },
  };
};
