import React, { useEffect, useRef, useState } from 'react';
import { EntryContext } from '../context/EntryContext';
import { Dictionary } from '../dictionaries';
import { canFocusField } from '../hooks/useQuietFocus';
import useSpeech from '../hooks/useSpeech';
import { learnAfterAll } from '../progress/exercises';
import { loadProgress } from '../progress/progress';
import { getNoun } from '../sections';
import { Button } from './Button';
import { EntryCard, findEntry } from './EntryCard';
import { Icon } from './Icon';
import { LookupHint } from './LookupWords';
import { StableHeight } from './StableHeight';

interface WithPreviousProps {
  dictionary: Dictionary;
  /** The entry that is asked now. */
  currentId: string | null;
  /** "I know it" was undone for an entry asked before. */
  onChange?: () => void;
  /** "2 of 15 done" */
  count: string;
  /** A line under the count. */
  note?: string;
  /** On the right of the count. */
  side?: React.ReactNode;
  children: React.ReactNode;
}

/** The count with a way back to the entries asked before. They are only shown: nothing is asked or marked again. */
export const WithPrevious: React.FC<WithPreviousProps> = ({ dictionary, currentId, onChange, count, note, side, children }) => {
  const [stored, setTrail] = useState({ currentId, before: [] as string[], shown: null as number | null });
  let trail = stored;
  if (stored.currentId !== currentId) {
    // Each entry once, and never the one that is asked now: its answer would be given away
    const before = [...stored.before.filter(id => id !== stored.currentId), ...(stored.currentId === null ? [] : [stored.currentId])];
    trail = { currentId, before: before.filter(id => id !== currentId), shown: null };
    setTrail(trail);
  }
  const { before, shown } = trail;
  const shownId = shown === null ? undefined : before[shown];
  const previous = (shown ?? before.length) - 1;
  const hasCard = (id: string | null) => id !== null && Object.values(findEntry(dictionary, id)).some(Boolean);
  const hasPrevious = previous >= 0 && hasCard(before[previous]);
  const noun = getNoun(dictionary);

  const { cancel } = useSpeech();
  const questionRef = useRef<HTMLDivElement>(null);
  const isLooking = shownId !== undefined;
  const wasLooking = useRef(isLooking);
  useEffect(() => {
    // Back at the question the learner can go on typing. On phones the keyboard would cover the page
    if (wasLooking.current && !isLooking && canFocusField()) questionRef.current?.querySelector('input')?.focus({ preventScroll: true });
    wasLooking.current = isLooking;
  }, [isLooking]);

  const show = (next: number | null) => {
    cancel();
    setTrail({ ...trail, shown: next });
  };

  return (
    <>
      <div className={`flex gap-0.5 ${side ? 'items-center' : 'items-start'}`}>
        {/* Grey at the first question, so that the count does not move later */}
        {hasCard(currentId) && (
          <button
            type="button"
            onClick={() => show(previous)}
            disabled={!hasPrevious}
            aria-label={`Previous ${noun}`}
            title={`Previous ${noun}`}
            className="icon-button -my-[11px] -ml-3 text-accent"
          >
            <Icon name="previous" size={22} />
          </button>
        )}
        <div className="min-w-0 text-[15px] font-semibold text-muted">{count}</div>
        {side && <div className="mb-1 ml-auto shrink-0 pl-2">{side}</div>}
      </div>
      {note && <p className="text-[15px] font-medium text-muted">{note}</p>}
      {/* The card is lower than the question, and without the height the page would jump */}
      <StableHeight>
        {shownId !== undefined && (
          <EntryContext.Provider value={`${dictionary.mode}:${shownId}`}>
            <p className="mt-4 text-[19px] font-bold">Previous {noun}</p>
            <div className="mt-3 read-card px-4 py-4 md:px-6">
              <EntryCard key={shownId} dictionary={dictionary} id={shownId} />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button autoFocus onClick={() => show(null)}>
                Back to the question
              </Button>
              {onChange && loadProgress(dictionary.name).known.includes(shownId) && (
                <button
                  type="button"
                  onClick={() => {
                    learnAfterAll(dictionary, shownId);
                    show(null);
                    onChange();
                  }}
                  className="text-button"
                >
                  Learn it after all
                </button>
              )}
            </div>
            <LookupHint />
          </EntryContext.Provider>
        )}
        {/* It stays as it is, with everything that was typed or tapped */}
        <div ref={questionRef} className={isLooking ? 'hidden' : undefined}>
          {children}
        </div>
      </StableHeight>
    </>
  );
};
