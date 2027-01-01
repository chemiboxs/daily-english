import React, { useRef, useState } from 'react';
import { EntryContext } from '../context/EntryContext';
import { Dictionary } from '../dictionaries';
import { useHeard, useShakeHint } from '../hooks/useShakeHint';
import { useSound } from '../hooks/useSound';
import { gameKey, useSavedRound } from '../progress/savedRound';
import { getAllForms } from '../sentences';
import { countOf } from '../sections';
import { MEET_SIZE } from '../settings';
import { Button } from './Button';
import { EntryCard, findEntry, getCardTexts } from './EntryCard';
import { LookupHint } from './LookupWords';
import { StableHeight } from './StableHeight';

interface MeetScreenProps {
  dictionary: Dictionary;
  /** One entry: "idiom" */
  noun: string;
  /** The word that the search found. If it is new, its card comes first. */
  firstId?: string;
  metIds: string[];
  knownIds: string[];
  onMeet: (id: string) => void;
  onKnow: (id: string) => void;
  /** Back from a card: the choice is undone. */
  onUndo: (id: string, isKnown: boolean) => void;
  /** The button of the first exercise. */
  nextStep?: React.ReactNode;
}

interface MeetRound {
  /** The cards of this round with the choice, in order. */
  choices: { id: string; isKnown: boolean }[];
  /** Number of the card when all are looked through again. */
  again: number | null;
}

const START: MeetRound = { choices: [], again: null };

/** New entries with what they mean. The learner chooses five to learn; those that are known are never asked. */
export const MeetScreen: React.FC<MeetScreenProps> = ({ dictionary, noun, firstId, metIds, knownIds, onMeet, onKnow, onUndo, nextStep }) => {
  // The name at the beginning keeps rounds of older versions out
  const [round, setRound] = useSavedRound<MeetRound>(gameKey('meet', dictionary.name), ['choices', dictionary.ids], () => START);
  const play = useSound();
  const seen = new Set([...metIds, ...knownIds]);
  // It stays the first one when the search result is forgotten
  const [first] = useState(firstId);
  const fresh = dictionary.ids.filter(id => !seen.has(id)).sort((a, b) => Number(b === first) - Number(a === first));
  const { again } = round;
  // An entry can be marked in the word list too, so a choice counts only while it is true
  const choices = round.choices.filter(({ id, isKnown }) => (isKnown ? knownIds : metIds).includes(id));
  const chosen = choices.filter(({ isKnown }) => !isKnown).map(({ id }) => id);
  const knownCount = choices.length - chosen.length;
  /** Fewer than five at the end of a list. */
  const target = Math.min(MEET_SIZE, chosen.length + fresh.length);
  const isAgain = again !== null;
  const id = (isAgain ? dictionary.ids[again] : chosen.length < MEET_SIZE ? fresh[0] : undefined) as string | undefined;

  const flagsRef = useRef<HTMLSpanElement>(null);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const isHeard = useHeard(id === undefined ? [] : getCardTexts(dictionary, id), id ?? '');
  const shaken = useRef({ id, count: 0 });
  // Each once per card, in turn: listen first, then choose
  useShakeHint(id !== undefined && !isAgain, `${id} ${isHeard}`, () => {
    if (shaken.current.id !== id) shaken.current = { id, count: 0 };
    if (isHeard && shaken.current.count === 0) shaken.current.count = 1;
    const [learn, know] = buttonsRef.current?.children ?? [];
    return [[flagsRef.current, learn, know][shaken.current.count++]];
  });

  if (id === undefined) {
    return (
      <>
        <h2 className="mt-2 text-[28px] font-bold leading-tight">
          {chosen.length > 0 ? `You chose ${countOf(chosen.length, noun)} to learn` : fresh.length > 0 ? `There are new ${noun}s to choose` : `No new ${noun}s are left`}
        </h2>
        {knownCount > 0 && <p className="mt-2 text-[19px] text-muted">You already know {knownCount}, so {knownCount === 1 ? 'it' : 'they'} will not be asked.</p>}
        {chosen.length > 0 && (
          <ul className="mt-4 divide-y divide-line read-card px-4">
            {chosen.map(shownId => {
              const { word, verb } = findEntry(dictionary, shownId);
              return (
                <li key={shownId} className="py-2.5 leading-snug">
                  <span className="font-bold">{verb ? getAllForms(verb) : word?.english}</span>
                  <span lang="uk" className="block text-muted">
                    {(verb ?? word)?.ukrainian}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          {nextStep}
          {fresh.length > 0 ? (
            <Button variant={nextStep ? 'outline' : 'primary'} takesEnter={!nextStep} onClick={() => setRound(START)}>
              Choose new {noun}s
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setRound({ choices: [], again: 0 })}>
              Look through all again
            </Button>
          )}
        </div>
      </>
    );
  }

  const { verb } = findEntry(dictionary, id);
  const keepKeyboardClosed = (e: React.MouseEvent) => e.preventDefault();
  const choose = (isKnown: boolean, { detail }: React.MouseEvent) => {
    // The second click of a double click would choose the next card, which nobody has read
    if (detail > 1) return;
    // "I know it" has a sound of its own
    if (!isKnown) play('next');
    (isKnown ? onKnow : onMeet)(id);
    setRound({ ...round, choices: [...choices, { id, isKnown }] });
  };
  const goBack = () => {
    if (isAgain) return setRound({ ...round, again: again - 1 });
    const last = choices[choices.length - 1];
    onUndo(last.id, last.isKnown);
    setRound({ ...round, choices: choices.slice(0, -1) });
  };

  return (
    <EntryContext.Provider value={`${dictionary.mode}:${id}`}>
      {isAgain ? (
        <p className="text-[15px] font-semibold text-muted">
          {again + 1} of {dictionary.ids.length}
        </p>
      ) : (
        <>
          <h2 className="text-[19px] font-bold leading-snug">
            Choose {countOf(target, noun)} to learn
          </h2>
          <p className="text-[15px] font-semibold text-muted">
            {chosen.length} of {target} chosen{knownCount > 0 && ` · ${knownCount} known`}
          </p>
        </>
      )}
      <div
        aria-live="polite"
        className={`mt-3 read-card px-4 py-4 md:min-h-[230px] md:px-6 ${verb ? 'min-h-[430px]' : 'min-h-[290px]'}`}
      >
        <StableHeight>
          <EntryCard key={id} dictionary={dictionary} id={id} flagsRef={flagsRef} />
        </StableHeight>
      </div>
      <div ref={buttonsRef} className="mt-5 flex flex-wrap items-center gap-2">
        {isAgain ? (
          <Button
            takesEnter
            onClick={() => {
              play('next');
              setRound({ ...round, again: again + 1 });
            }}
          >
            Next
          </Button>
        ) : (
          <>
            <Button onClick={e => choose(false, e)}>Learn it</Button>
            <Button variant="outline" onClick={e => choose(true, e)}>
              I know it
            </Button>
          </>
        )}
        {(isAgain ? again > 0 : choices.length > 0) && (
          <button type="button" onMouseDown={keepKeyboardClosed} onClick={goBack} className="text-button">
            Back
          </button>
        )}
        {isAgain && (
          <button type="button" onMouseDown={keepKeyboardClosed} onClick={() => setRound({ ...round, again: dictionary.ids.length })} className="text-button">
            Finish
          </button>
        )}
      </div>
      <LookupHint />
    </EntryContext.Provider>
  );
};
