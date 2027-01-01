import React from 'react';
import { useLookup } from '../context/LookupProvider';
import { hasKeyboard } from '../typing';
import { splitWords } from '../utils/lookup';

interface LookupWordsProps {
  /** The text to show: the whole sentence or a piece of it. */
  text: string;
  sentence?: string;
  /** Where `text` begins in the sentence. */
  offset?: number;
  canShow?: (start: number, end: number) => boolean;
  /** Where the words begin that the search found. */
  marked?: number[];
  /** Tab stops at its first word. One word of a sentence is enough: the arrows lead to the others. */
  hasStop?: boolean;
}

const showAll = () => true;

/** The arrows go from word to word, also into the next sentence, but not out of an open window. */
const moveTo = (word: HTMLElement, step: number): void => {
  const area = word.closest('[data-modal]') ?? document.getElementById('root') ?? document;
  const words = [...area.querySelectorAll<HTMLElement>('[data-lookup-word]')].filter(other => other.offsetParent !== null);
  words[words.indexOf(word) + step]?.focus();
};

/** Text in which every word can be tapped to see its meaning, or opened with Enter. */
export const LookupWords: React.FC<LookupWordsProps> = ({ text, sentence = text, offset = 0, canShow = showAll, marked, hasStop = offset === 0 }) => {
  const { target, toggle } = useLookup();
  const pieces = splitWords(text);
  const first = pieces.find(({ isWord }) => isWord);

  return (
    <>
      {pieces.map(piece => {
        if (!piece.isWord) return piece.text;
        const start = offset + piece.start;
        const isOpen = target?.sentence === sentence && target.start === start;
        const open = (word: HTMLElement, opener?: HTMLElement) =>
          toggle({ sentence, start, word: piece.text, place: word.getBoundingClientRect(), canShow, opener });
        return (
          <span
            key={start}
            data-lookup-word
            onMouseDown={e => e.preventDefault()}
            tabIndex={hasStop && piece === first ? 0 : -1}
            onClick={e => open(e.currentTarget)}
            onKeyDown={e => {
              const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (e.ctrlKey || e.metaKey || e.altKey || (step === 0 && e.key !== 'Enter' && e.key !== ' ')) return;
              // Enter would also press "Next"
              e.preventDefault();
              if (step !== 0) moveTo(e.currentTarget, step);
              else if (!e.repeat) open(e.currentTarget, e.currentTarget);
            }}
            className={`cursor-pointer rounded decoration-accent decoration-dotted decoration-2 underline-offset-4 hover:underline ${
              isOpen ? 'bg-accent/20' : marked?.includes(start) ? 'bg-accent/15 font-bold text-ink' : ''
            }`}
          >
            {piece.text}
          </span>
        );
      })}
    </>
  );
};

/** Tells about the tapping until the learner has tried it once. */
export const LookupHint: React.FC = () => {
  const { isHintShown, hideHint } = useLookup();
  if (!isHintShown) return null;
  return (
    <p className="mt-4 flex items-center justify-between gap-2 text-[16px] leading-snug text-muted typing:hidden">
      <span>
        Tap any word in a sentence to see what it means.
        {hasKeyboard() && ' With the keyboard: Tab to the sentence, then ← → and Enter.'}
      </span>
      <button type="button" onMouseDown={e => e.preventDefault()} onClick={hideHint} className="text-button">
        OK
      </button>
    </p>
  );
};
