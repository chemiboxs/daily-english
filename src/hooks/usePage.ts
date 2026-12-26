import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SECTIONS, SectionId } from '../sections';
import { whenHistoryIsReady } from './useBackToClose';

const OTHER_PAGES = ['practice', 'review', 'mix', 'summary', 'typing', 'typing-text', 'typing-keys', 'grammar', 'grammar-mixed', 'topic'] as const;

/** "home", a section with its lists, or the screen with the questions. "typing" has the texts, "typing-text" one of them, "typing-keys" the practice of tricky keys. "grammar" has the list, "topic" one of them, "grammar-mixed" questions from several. */
export type Page = 'home' | SectionId | (typeof OTHER_PAGES)[number];

const readPage = (): Page => {
  const name = window.location.hash.slice(1);
  return OTHER_PAGES.find(page => page === name) ?? SECTIONS.find(({ id }) => id === name)?.id ?? 'home';
};

const toUrl = (page: Page) =>
  page === 'home' ? window.location.pathname + window.location.search : `#${page}`;

/** The page is kept in the address, so the Back button of the browser and of the phone works too. */
export const usePage = () => {
  const [page, setPage] = useState(readPage);

  useEffect(() => {
    const handle = () => setPage(readPage());
    window.addEventListener('popstate', handle);
    return () => window.removeEventListener('popstate', handle);
  }, []);

  // A page that is opened begins at its top. "Back" leads to the place where the learner was
  const places = useRef<Partial<Record<Page, number>>>({});
  useLayoutEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    root.scrollTo(0, places.current[page] ?? 0);
    const remember = () => {
      places.current[page] = root.scrollTop;
    };
    root.addEventListener('scroll', remember);
    return () => root.removeEventListener('scroll', remember);
  }, [page]);

  return {
    page,
    open: (next: Page) => {
      if (next === page) return;
      delete places.current[next];
      setPage(next);
      whenHistoryIsReady(() => {
        // An open window has a step of its own, and the new page takes its place
        const change = window.history.state?.isWindow ? 'replaceState' : 'pushState';
        window.history[change]({ from: page }, '', toUrl(next));
      });
    },
    /** One level up. It steps back if the learner came from there, so the history does not grow in circles. */
    goUp: (target: Page) => {
      setPage(target);
      whenHistoryIsReady(() => {
        if (window.history.state?.from === target) window.history.back();
        else window.history.replaceState(null, '', toUrl(target));
      });
    },
  };
};
