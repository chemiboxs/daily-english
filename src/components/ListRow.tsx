import React, { useState } from 'react';
import { Dictionary } from '../dictionaries';
import { ListEntry } from '../types/vocabulary';
import { describeOtherAnswers } from '../utils/answer';
import { Icon } from './Icon';
import { LookupWords } from './LookupWords';
import { SourcePath } from './SourcePath';
import { SpeakButton } from './SpeakButton';

interface ListRowProps {
  entry: ListEntry;
  /** Another accepted answer that the search found. */
  via?: string;
  state?: string;
  action?: { label: string; onClick: () => void };
  onOpenList?: (list: Dictionary) => void;
}

/** An entry of a word list. Its sentences are shown after a tap, and a button to change its state. */
export const ListRow: React.FC<ListRowProps> = ({
  entry,
  via,
  state,
  action,
  onOpenList,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const otherAnswers = describeOtherAnswers(entry, entry.english);

  return (
    <li className="list-row border-b border-line px-5 md:px-7">
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="grid min-h-[52px] min-w-0 flex-1 grid-cols-[1fr_1fr_16px] items-center gap-2 py-1.5 text-left text-[17px] leading-snug -outline-offset-2"
        >
          <span className="break-words font-bold">
            {entry.english}
            {via && <span className="block text-[15px] font-medium text-muted">also: {via}</span>}
          </span>
          <span lang="uk" className="break-words">
            {entry.ukrainian}
            {state && <span lang="en" className="block text-[14px] font-semibold text-muted">{state}</span>}
          </span>
          <span className={`text-muted ${isOpen ? 'rotate-180' : ''}`}>
            <Icon name="down" size={16} />
          </span>
        </button>
        {/* The voice makes a pause at a comma, and could read a slash aloud */}
        <SpeakButton
          text={entry.speech ?? entry.english.split(' / ').join(', ')}
          label={`Listen: ${entry.english}`}
          className="-mr-1.5"
        />
      </div>
      {isOpen && (
        <div className="pb-3 text-muted">
          {entry.tip && (
            <p lang="uk" className="pb-1 text-ink">
              {entry.tip}
            </p>
          )}
          {otherAnswers && <p className="pb-1">Also accepted: {otherAnswers}</p>}
          {entry.phrases?.map(phrase => (
            <div key={phrase} className="mb-1">
              <div className="flex items-center justify-between gap-2">
                <p>
                  <LookupWords text={phrase} />
                </p>
                <SpeakButton text={phrase} label={`Listen: ${phrase}`} className="-mr-1.5" />
              </div>
              {entry.examplesOf?.[phrase] && onOpenList && (
                <SourcePath list={entry.examplesOf[phrase].list} word={entry.examplesOf[phrase].english} onOpen={onOpenList} />
              )}
            </div>
          ))}
          {action && (
            <button type="button" onClick={action.onClick} className="text-button -ml-3">
              {action.label}
            </button>
          )}
          {entry.list && onOpenList && <SourcePath list={entry.list} onOpen={onOpenList} />}
        </div>
      )}
    </li>
  );
};
