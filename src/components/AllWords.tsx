import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FoundEntry, searchEverything } from '../allWords';
import { EntryContext } from '../context/EntryContext';
import { Dictionary } from '../dictionaries';
import { searchLists } from '../sections';
import { GRAMMAR } from '../grammar';
import { hasFromWordStart, hasWholeWords, normalize } from '../utils/search';
import { FoundSentences } from './FoundSentences';
import { ListLink } from './ListLink';
import { ListRow } from './ListRow';
import { Modal } from './Modal';
import { PanelHeader } from './PanelHeader';
import { SearchField } from './SearchField';
import { TopicLink } from './GrammarScreen';

const ROWS = 100;

/** There are thousands of entries: more of them appear shortly before the end is reached. */
const Rows: React.FC<{ entries: FoundEntry[]; onOpenList: (dictionary: Dictionary, word?: string) => void; onChange: () => void }> = ({ entries, onOpenList, onChange }) => {
  const [count, setCount] = useState(ROWS);
  const endRef = useRef<HTMLDivElement>(null);
  const hasMore = count < entries.length;
  useEffect(() => {
    const end = endRef.current;
    if (!end) return;
    const observer = new IntersectionObserver(([{ isIntersecting }]) => isIntersecting && setCount(shown => shown + ROWS), {
      root: end.parentElement,
      rootMargin: '1500px',
    });
    observer.observe(end);
    return () => observer.disconnect();
  }, [count, hasMore]);
  return (
    <>
      <ul>
        {entries.slice(0, count).map(({ key, entry, via }) => (
          <EntryContext.Provider key={key ?? entry.id} value={key}>
            <ListRow entry={entry} via={via} onOpenList={onOpenList} onChange={onChange} />
          </EntryContext.Provider>
        ))}
      </ul>
      {hasMore && <div ref={endRef} />}
    </>
  );
};

interface AllWordsProps {
  /** The text of the last search, if the learner followed one of its results. */
  lastSearch: string;
  onSearch: (search: string) => void;
  /** A word was chosen to learn, so the exercise under the search has to look again. */
  onChange: () => void;
  /** With the found word, if it was one. */
  onOpenList: (dictionary: Dictionary, word?: string) => void;
  onOpenTopic: (id: string) => void;
  onClose: () => void;
}

/** One search for the lists, for all words, phrases, verbs, mix-ups and prepositions, and for the sentences of every section. */
export const AllWords: React.FC<AllWordsProps> = ({ lastSearch, onSearch, onChange, onOpenList: openList, onOpenTopic: openTopic, onClose }) => {
  const [search, setSearch] = useState(lastSearch);
  const onOpenList = (dictionary: Dictionary, word?: string) => {
    onSearch(search);
    openList(dictionary, word);
  };
  const onOpenTopic = (id: string) => {
    onSearch(search);
    openTopic(id);
  };
  const close = () => {
    onSearch('');
    onClose();
  };
  // The word itself, then the lists, then everything else
  const { exact, others, inside, sentences, closest: similar, switched } = useMemo(() => searchEverything(search), [search]);
  const lists = useMemo(() => searchLists(search), [search]);

  /** "past" or "article". A shorter text must be a whole word, like "if". */
  const query = normalize(search);
  const matches = query.length < 3 ? hasWholeWords : hasFromWordStart;
  // "comparatives" for "comparative"
  const names = [query, query.replace(/([a-z]{4})s$/, '$1')];
  const topics = query === '' ? [] : GRAMMAR.filter(({ title, keywords }) => {
    const text = normalize(`${title} ${keywords} Grammar`);
    // "минулий час" for "минулий простий час"
    return names.some(name => matches(text, name)) || (/[а-яіїєґ]/.test(query) && query.split(' ').every(word => matches(text, word)));
  });

  const closest = topics.length + lists.length > 0 ? [] : similar;

  const wordCount = exact.length + others.length + inside.length;
  const counts = [
    topics.length > 0 && `Grammar: ${topics.length}`,
    lists.length > 0 && `Lists: ${lists.length}`,
    wordCount > 0 && `Words and phrases: ${wordCount.toLocaleString('en')}`,
    sentences.length > 0 && `Sentences: ${sentences.length.toLocaleString('en')}`,
  ].filter(Boolean);

  const renderEntries = (entries: FoundEntry[]) => entries.length > 0 && <Rows entries={entries} onOpenList={onOpenList} onChange={onChange} />;
  // Only parts of other words were found, "sandwich" for "wich", so the closest words come first
  const hasOnlyInside = counts.length > 0 && closest.length > 0;

  return (
    <Modal labelledBy="all-title" onClose={close} placement="right">
      <PanelHeader id="all-title" title="Search" onClose={close} />
      <div className="flex shrink-0 flex-col gap-2 border-b border-line px-5 pb-3 md:px-7">
        <SearchField value={search} onChange={setSearch} />
        <p role="status" className="text-[15px] text-muted">
          {switched && `Nothing found for “${search.trim()}”. With the other keyboard it is “${switched}”. `}
          {counts.length > 0
            ? counts.join('. ')
            : closest.length > 0
              ? `Nothing found for “${search.trim()}”. The closest words:`
              : search.trim() === ''
                ? 'Type a word in English or Ukrainian.'
                : `Nothing found for “${search.trim()}”. Check the spelling or try one word.`}
        </p>
      </div>
      <div key={query} className="flex-1 overflow-y-auto">
        {hasOnlyInside && <h3 className="px-5 pt-3 font-bold md:px-7">The closest words</h3>}
        {renderEntries(closest)}
        {hasOnlyInside && <h3 className="border-t border-line px-5 pt-3 font-bold md:px-7">Also found</h3>}
        {renderEntries(exact)}
        {topics.length > 0 && (
          <section aria-label="Grammar" className="border-b border-line px-2 py-2 md:px-4">
            {topics.map(topic => (
              <TopicLink key={topic.id} topic={topic} onOpen={() => onOpenTopic(topic.id)} />
            ))}
          </section>
        )}
        {lists.length > 0 && (
          <section aria-label="Lists" className="border-b border-line px-2 py-2 md:px-4">
            {lists.map(({ dictionary, place }) => (
              <ListLink key={dictionary.name} dictionary={dictionary} place={place} onOpen={() => onOpenList(dictionary)} />
            ))}
          </section>
        )}
        {renderEntries(others)}
        {sentences.length > 0 && <FoundSentences sentences={sentences} onOpenList={onOpenList} onOpenTopic={onOpenTopic} />}
        {/* "caterpillar" and "location" for "cat" */}
        {renderEntries(inside)}
      </div>
    </Modal>
  );
};
