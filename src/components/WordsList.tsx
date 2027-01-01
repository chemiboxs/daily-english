import React, { useMemo, useState } from 'react';
import { Dictionary, getListEntries } from '../dictionaries';
import { EntryContext } from '../context/EntryContext';
import { getStartedIds, learnAfterAll, learnAgain } from '../progress/exercises';
import { setKnown } from '../progress/known';
import { loadProgress } from '../progress/progress';
import { getNoun } from '../sections';
import { ListEntry } from '../types/vocabulary';
import { ListRow } from './ListRow';
import { Modal } from './Modal';
import { PanelHeader } from './PanelHeader';
import { Segmented } from './Segmented';

type Tab = 'all' | 'new' | 'learning' | 'learned' | 'known';

/** Letters and texts are few and have their own way. */
const hasKnown = ({ mode }: Dictionary) => mode !== 'letters' && mode !== 'shadowing';

const STATES = { new: 'New', learning: 'Learning', learned: 'Learned', known: 'Known', all: '' };

interface WordsListProps {
  dictionary: Dictionary;
  /** "Idioms in this list" */
  title: string;
  /** The entry that the search led to. */
  foundId?: string;
  /** Something was marked, so the exercise has to look again. */
  onChange: () => void;
  onClose: () => void;
}

export const WordsList: React.FC<WordsListProps> = ({ dictionary, title, foundId, onChange, onClose }) => {
  const [tab, setTab] = useState<Tab>('all');
  const all = useMemo(() => getListEntries(dictionary), [dictionary]);
  const nouns = `${getNoun(dictionary)}s`;

  const progress = loadProgress(dictionary.name);
  const learned = new Set(progress.learned);
  const known = new Set(progress.known);
  const started = new Set(getStartedIds(dictionary));
  const getState = (id: string): Tab =>
    learned.has(id) ? 'learned' : known.has(id) ? 'known' : started.has(id) ? 'learning' : 'new';
  const lists: Record<Tab, ListEntry[]> = {
    all,
    new: all.filter(({ id }) => getState(id) === 'new'),
    learning: all.filter(({ id }) => getState(id) === 'learning'),
    learned: all.filter(({ id }) => getState(id) === 'learned'),
    known: all.filter(({ id }) => getState(id) === 'known'),
  };
  const mark = (id: string, isKnown: boolean) => {
    if (isKnown) setKnown(dictionary.name, id, true);
    else learnAfterAll(dictionary, id);
    onChange();
  };
  const shown = lists[tab];

  return (
    <Modal labelledBy="list-title" onClose={onClose} placement="right">
      <PanelHeader id="list-title" title={title} onClose={onClose} />
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-line px-5 pb-3 md:px-7">
        <p className="-mt-2 font-semibold leading-tight text-muted">{dictionary.title}</p>
        <Segmented
          label={`Which ${nouns}`}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: 'All', count: all.length },
            { value: 'new', label: 'New', count: lists.new.length },
            { value: 'learning', label: 'Learning', count: lists.learning.length },
            { value: 'learned', label: 'Learned', count: lists.learned.length },
            ...(hasKnown(dictionary) ? [{ value: 'known' as const, label: 'Known', count: lists.known.length }] : []),
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <p className="px-5 py-8 text-center text-muted">
          No {nouns} here yet.
        </p>
      ) : (
        <ul key={`${tab} ${dictionary.name}`} className="flex-1 overflow-y-auto">
          {shown.map(entry => (
            <EntryContext.Provider key={entry.id} value={`${dictionary.mode}:${entry.id}`}>
              <ListRow
                entry={entry}
                isFound={tab === 'all' && entry.id === foundId}
                state={STATES[getState(entry.id)]}
                action={
                  !hasKnown(dictionary)
                    ? undefined
                    : learned.has(entry.id)
                    ? {
                        label: 'Not learned yet',
                        onClick: () => {
                          learnAgain(dictionary, entry.id);
                          onChange();
                        },
                      }
                    : known.has(entry.id)
                      ? { label: 'Learn it after all', onClick: () => mark(entry.id, false) }
                      : { label: 'I know it', onClick: () => mark(entry.id, true) }
                }
              />
            </EntryContext.Provider>
          ))}
        </ul>
      )}
    </Modal>
  );
};
