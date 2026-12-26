import React, { useMemo, useState } from 'react';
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

interface AllWordsProps {
  onOpenList: (dictionary: Dictionary) => void;
  onOpenTopic: (id: string) => void;
  onClose: () => void;
}

/** One search for the lists, for all words, phrases, verbs, mix-ups and prepositions, and for the sentences of every section. */
export const AllWords: React.FC<AllWordsProps> = ({ onOpenList, onOpenTopic, onClose }) => {
  const [search, setSearch] = useState('');
  // The word itself, then the lists, then everything else
  const { exact, others, inside, sentences } = useMemo(() => searchEverything(search), [search]);
  const lists = useMemo(() => searchLists(search), [search]);

  /** "past" or "article". A shorter text must be a whole word, like "if". */
  const query = normalize(search);
  const matches = query.length < 3 ? hasWholeWords : hasFromWordStart;
  const topics = query === '' ? [] : GRAMMAR.filter(({ title, keywords }) => matches(normalize(`${title} ${keywords} Grammar`), query));

  const wordCount = exact.length + others.length + inside.length;
  const counts = [
    topics.length > 0 && `Grammar: ${topics.length}`,
    lists.length > 0 && `Lists: ${lists.length}`,
    wordCount > 0 && `Words and phrases: ${wordCount.toLocaleString('en')}`,
    sentences.length > 0 && `Sentences: ${sentences.length.toLocaleString('en')}`,
  ].filter(Boolean);

  const renderEntries = (entries: FoundEntry[]) =>
    entries.map(({ key, entry, via }) => (
      <EntryContext.Provider key={key ?? entry.id} value={key}>
        <ListRow entry={entry} via={via} onOpenList={onOpenList} />
      </EntryContext.Provider>
    ));

  return (
    <Modal labelledBy="all-title" onClose={onClose} placement="right">
      <PanelHeader id="all-title" title="Search" onClose={onClose} />
      <div className="flex shrink-0 flex-col gap-2 border-b border-line px-5 pb-3 md:px-7">
        <SearchField value={search} onChange={setSearch} />
        <p role="status" className="text-[15px] text-muted">
          {counts.length > 0 ? counts.join('. ') : 'Nothing found.'}
        </p>
      </div>
      <div key={search} className="flex-1 overflow-y-auto">
        {exact.length > 0 && <ul>{renderEntries(exact)}</ul>}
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
        {others.length > 0 && <ul>{renderEntries(others)}</ul>}
        {sentences.length > 0 && <FoundSentences sentences={sentences} onOpenList={onOpenList} onOpenTopic={onOpenTopic} />}
        {/* "caterpillar" and "location" for "cat" */}
        {inside.length > 0 && <ul>{renderEntries(inside)}</ul>}
      </div>
    </Modal>
  );
};
