import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { LookupTarget } from '../context/LookupProvider';
import { isFocusLost } from '../hooks/useQuietFocus';
import { findPhrase, findWord } from '../lookup';
import { Icon } from './Icon';
import { MoreInEnglish } from './MoreInEnglish';
import { SpeakButton } from './SpeakButton';

const WIDTH = 320;
const MARGIN = 12;
const GAP = 8;
/** Enough for the meaning. With less room below the word, the card goes above it. */
const COMFORTABLE_HEIGHT = 230;

/** Next to the word, inside the part of the screen that the phone keyboard leaves free. */
const getPlace = (word: DOMRect): React.CSSProperties => {
  const top = window.visualViewport?.offsetTop ?? 0;
  const bottom = top + (window.visualViewport?.height ?? window.innerHeight);
  const below = bottom - word.bottom - GAP - MARGIN;
  const above = word.top - top - GAP - MARGIN;
  const width = Math.min(WIDTH, window.innerWidth - 2 * MARGIN);
  const center = word.left + word.width / 2 - width / 2;
  const left = Math.max(MARGIN, Math.min(center, window.innerWidth - width - MARGIN));
  return below >= COMFORTABLE_HEIGHT || below >= above
    ? { left, width, top: word.bottom + GAP, maxHeight: below }
    : { left, width, bottom: window.innerHeight - word.top + GAP, maxHeight: above };
};

export const LookupCard: React.FC<{ target: LookupTarget; onClose: () => void }> = ({ target, onClose }) => {
  const { word, sentence, start, place, canShow, opener } = target;
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!opener) return;
    cardRef.current?.focus({ preventScroll: true });
    return () => {
      // Not if something else was clicked. The card is already out of the page here
      if (isFocusLost()) opener.focus({ preventScroll: true });
    };
  }, [opener]);
  /** After its last button, or before the first one, the focus goes back to the word. */
  const leaveWithTab = (event: React.KeyboardEvent) => {
    if (event.key !== 'Tab' || !opener) return;
    event.stopPropagation();
    const buttons = [...(cardRef.current?.querySelectorAll<HTMLElement>('button:enabled, a[href]') ?? [])];
    const position = buttons.indexOf(document.activeElement as HTMLElement);
    if (event.shiftKey ? position > 0 : position < buttons.length - 1) return;
    event.preventDefault();
    onClose();
  };
  const meaning = findWord(word);
  const phrase = findPhrase(sentence, start, canShow);
  const entry = meaning.base ?? (word === 'I' ? 'I' : meaning.word);

  return createPortal(
    <div
      ref={cardRef}
      data-lookup-card
      tabIndex={-1}
      onKeyDown={leaveWithTab}
      role="dialog"
      aria-label={`Meaning of ${word}`}
      // The answer field keeps its focus, and the phone its keyboard
      onMouseDown={e => e.preventDefault()}
      style={getPlace(place)}
      className="fixed z-[110] overflow-y-auto outline-none overscroll-contain rounded-2xl border-2 border-edge bg-surface py-2.5 pl-4 pr-1.5 text-[17px] leading-snug text-ink shadow-lg"
    >
      {phrase && (
        <div className="mb-2 mr-2.5 border-b border-line pb-2">
          <p className="text-[20px] font-bold">{phrase.english}</p>
          <p lang="uk">{phrase.ukrainian}</p>
          <MoreInEnglish text={phrase.english} kind="phrase" />
        </div>
      )}
      <div className="flex items-center">
        <p className="min-w-0 flex-1 break-words text-[20px] font-bold">
          {meaning.word === 'i' ? 'I' : word}
          {meaning.base && <span className="text-[17px] font-medium text-muted"> ({meaning.base})</span>}
        </p>
        <SpeakButton text={meaning.word} label={`Listen: ${word}`} />
        <button type="button" onClick={onClose} aria-label="Close" className="icon-button text-muted">
          <Icon name="close" size={18} />
        </button>
      </div>
      <p lang={meaning.ukrainian ? 'uk' : undefined} className="mr-2.5">
        {meaning.ukrainian ?? 'No translation in the app yet.'}
      </p>
      <MoreInEnglish text={entry} kind="word" />
    </div>,
    document.body
  );
};
