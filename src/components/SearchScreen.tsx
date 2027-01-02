import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FoundEntry, searchEverything } from '../allWords';
import { EntryContext } from '../context/EntryContext';
import { Dictionary } from '../dictionaries';
import { LevelChoice } from '../levels';
import { Filters, NO_FILTERS, createFilter, hasFilters } from '../searchFilters';
import { searchLists } from '../sections';
import { GRAMMAR } from '../grammar';
import { collectTopics, countTopicWords, getTopicLevels } from '../topicWords';
import { SENSE_LEVELS } from '../senses';
import type { ListEntry } from '../types/vocabulary';
import { hasFromWordStart, hasWholeWords, normalize } from '../utils/search';
import { WORD_TOPICS, WordTopic, WordTopicId } from '../wordTopics';
import { FoundSentences } from './FoundSentences';
import { LevelSwitch, pickLevel } from './LevelSwitch';
import { ListLink } from './ListLink';
import { ListRow } from './ListRow';
import { ProgressRow } from './ProgressRow';
import { SearchFilters } from './SearchFilters';
import { Segmented } from './Segmented';
import { SearchField } from './SearchField';
import { TopicLink } from './GrammarScreen';

const ROWS = 100;

type View = 'words' | 'topics';

/** What was searched and chosen. It stays while the learner follows a result and comes back. */
export interface SearchState {
  text: string;
  view: View;
  filters: Filters;
}

export const NEW_SEARCH: SearchState = { text: '', view: 'words', filters: NO_FILTERS };

/** "A2, B1": the levels of its meanings. */
const describeLevels = ({ senses = [] }: ListEntry): string | undefined =>
  SENSE_LEVELS.filter(level => senses.some(sense => sense.level === level)).join(', ') || undefined;

/** There are thousands of entries: more of them appear shortly before the end is reached. */
const Rows: React.FC<{ entries: FoundEntry[]; onOpenList: (dictionary: Dictionary, word?: string) => void; onChange: () => void }> = ({ entries, onOpenList, onChange }) => {
  const [count, setCount] = useState(ROWS);
  const endRef = useRef<HTMLDivElement>(null);
  const hasMore = count < entries.length;
  useEffect(() => {
    const end = endRef.current;
    if (!end) return;
    const observer = new IntersectionObserver(([{ isIntersecting }]) => isIntersecting && setCount(shown => shown + ROWS), {
      root: document.getElementById('root'),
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
            <ListRow entry={entry} via={via} state={describeLevels(entry)} onOpenList={onOpenList} onChange={onChange} />
          </EntryContext.Provider>
        ))}
      </ul>
      {hasMore && <div ref={endRef} />}
    </>
  );
};

interface SearchScreenProps {
  saved: React.MutableRefObject<SearchState>;
  /** For the topics. The words have a filter of their own. */
  level: LevelChoice;
  chosenLevel: LevelChoice;
  onLevel: (level: LevelChoice) => void;
  /** The topic opened last. */
  current?: WordTopicId;
  /** A word was chosen to learn. */
  onChange: () => void;
  /** With the found word, if it was one. */
  onOpenList: (dictionary: Dictionary, word?: string) => void;
  /** One of Grammar. */
  onOpenTopic: (id: string) => void;
  onOpenWordTopic: (id: WordTopicId) => void;
}

/**
 * One search for the topics, the lists, all words, phrases, verbs, mix-ups and prepositions, and for the sentences of every section.
 * A switch shows either the words, with their filters, or the topics with their progress.
 */
export const SearchScreen: React.FC<SearchScreenProps> = ({ saved, level: wanted, chosenLevel, onLevel, current, onChange, onOpenList, onOpenTopic, onOpenWordTopic }) => {
  const [state, setState] = useState(saved.current);
  const change = (part: Partial<SearchState>) => setState((saved.current = { ...state, ...part }));
  const { text: search, view, filters } = state;
  const levels = getTopicLevels();
  const level = pickLevel(levels, wanted);
  const wordTopics = collectTopics(level);
  // The word itself, then the lists, then everything else
  const { exact, others, inside, sentences, closest: similar, switched } = useMemo(() => searchEverything(search), [search]);
  const lists = useMemo(() => searchLists(search), [search]);

  /** "past" or "article". A shorter text must be a whole word, like "if". */
  const query = normalize(search);
  const matches = query.length < 3 ? hasWholeWords : hasFromWordStart;
  // "comparatives" for "comparative"
  const names = [query, query.replace(/([a-z]{4})s$/, '$1')];
  const isAbout = (words: string): boolean => {
    const text = normalize(words);
    // "минулий час" for "минулий простий час"
    return names.some(name => matches(text, name)) || (/[а-яіїєґ]/.test(query) && query.split(' ').every(word => matches(text, word)));
  };
  const topics = query === '' ? [] : GRAMMAR.filter(({ title, keywords }) => isAbout(`${title} ${keywords} Grammar`));
  const foundTopics = query === '' ? [] : WORD_TOPICS.filter(({ name, keywords }) => isAbout(`${name} ${keywords}`));

  const closest = foundTopics.length + topics.length + lists.length > 0 ? [] : similar;

  const wordCount = exact.length + others.length + inside.length;
  const counts = [
    foundTopics.length > 0 && `Topics: ${foundTopics.length}`,
    topics.length > 0 && `Grammar: ${topics.length}`,
    lists.length > 0 && `Lists: ${lists.length}`,
    wordCount > 0 && `Words and phrases: ${wordCount.toLocaleString('en')}`,
    sentences.length > 0 && `Sentences: ${sentences.length.toLocaleString('en')}`,
  ].filter(Boolean);

  const entries = [...exact, ...others, ...inside];
  const isFiltered = hasFilters(filters);
  // Words that only stand in sentences, verbs and groups have no level or topic of their own
  const fits = useMemo(createFilter, [search, filters]);
  const fitting = isFiltered ? entries.filter(({ entry }) => fits(entry, filters)) : entries;
  const toLearn = entries.filter(({ key }) => key).length;
  /** A search without a filter also finds topics, lists, rules and sentences. */
  const isList = query === '' || (isFiltered && wordCount > 0);

  const renderEntries = (entries: FoundEntry[]) => entries.length > 0 && <Rows entries={entries} onOpenList={onOpenList} onChange={onChange} />;
  // Only parts of other words were found, "sandwich" for "wich", so the closest words come first
  const hasOnlyInside = counts.length > 0 && closest.length > 0;

  const renderTopic = ({ id, name }: WordTopic) => {
    // A topic without words at this level is only found by its name, and then shows all of them
    const groups = wordTopics.get(id) ?? (view === 'topics' ? undefined : collectTopics('All').get(id));
    return groups && <ProgressRow key={id} title={name} note={view === 'topics' ? undefined : 'Topic'} {...countTopicWords(groups)} isCurrent={view === 'topics' && id === current} onOpen={() => onOpenWordTopic(id)} />;
  };

  const isEmpty = counts.length === 0;
  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-3 px-5 pb-8 pt-3 md:px-7 md:pt-5">
      <Segmented<View>
        label="What to show"
        value={view}
        onChange={value => change({ view: value })}
        options={[
          { value: 'words', label: 'Words and phrases' },
          { value: 'topics', label: 'Topics' },
        ]}
        isRaised
      />
      {view === 'topics' ? (
        <>
          <LevelSwitch levels={levels} value={level} chosen={chosenLevel} onChange={onLevel} />
          <section aria-label="Topics" className="rounded-2xl border-2 border-line bg-surface p-1">
            {WORD_TOPICS.map(renderTopic)}
          </section>
        </>
      ) : (
        <>
          <div className="sticky top-0 z-10 bg-page py-1">
            <SearchField value={search} onChange={text => change({ text })} />
          </div>
          <SearchFilters
            value={filters}
            onChange={value => change({ filters: value })}
            onCount={wanted => entries.filter(({ entry }) => fits(entry, wanted)).length}
          />
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p role="status" className={isList ? 'text-[17px] font-bold' : 'text-[15px] text-muted'}>
              {switched && `Nothing found for “${search.trim()}”. With the other keyboard it is “${switched}”. `}
              {isList
                ? `${fitting.length.toLocaleString('en')}${isFiltered ? ` of ${wordCount.toLocaleString('en')}` : ''} words and phrases`
                : !isEmpty
                  ? counts.join('. ')
                  : closest.length > 0
                    ? `Nothing found for “${search.trim()}”. The closest words:`
                    : `Nothing found for “${search.trim()}”. Check the spelling or try one word.`}
            </p>
            {(isFiltered || search !== '') && (
              <button type="button" onClick={() => change({ text: '', filters: NO_FILTERS })} className="text-button -mr-3 shrink-0">
                Clear all
              </button>
            )}
          </div>
          {query === '' && !isFiltered && (
            <p className="-mt-3 text-[15px] text-muted">
              {toLearn.toLocaleString('en')} to learn, and {(wordCount - toLearn).toLocaleString('en')} more from the example sentences to look up and listen to.
            </p>
          )}
          {isList ? (
            fitting.length > 0 ? (
              <div key={`${query} ${JSON.stringify(filters)}`} className="overflow-hidden rounded-2xl border-2 border-line bg-surface">
                {renderEntries(fitting)}
              </div>
            ) : (
              <p>Nothing fits these filters. Remove one of them.</p>
            )
          ) : (
            (!isEmpty || closest.length > 0) && (
              <div key={query} className="overflow-hidden rounded-2xl border-2 border-line bg-surface">
                {hasOnlyInside && <h3 className="px-5 pt-3 font-bold md:px-7">The closest words</h3>}
                {renderEntries(closest)}
                {hasOnlyInside && <h3 className="border-t border-line px-5 pt-3 font-bold md:px-7">Also found</h3>}
                {renderEntries(exact)}
                {foundTopics.length > 0 && (
                  <section aria-label="Topics" className="border-b border-line px-2 py-2 md:px-4">
                    {foundTopics.map(renderTopic)}
                  </section>
                )}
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
            )
          )}
        </>
      )}
    </main>
  );
};
