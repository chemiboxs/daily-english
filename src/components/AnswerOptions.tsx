import React, { useEffect, useRef } from 'react';
import { isFocusLost } from '../hooks/useQuietFocus';
import { hasKeyboard } from '../typing';

interface AnswerOptionsProps {
  options: string[];
  /** The right one. It is marked as soon as something is picked. */
  answer: string;
  /** Empty until the learner has picked. */
  picked: string;
  onPick: (option: string) => void;
  /** Single words stand side by side or in two columns, letters in four, sentences below each other. */
  layout: 'row' | 'grid' | 'letters' | 'column';
  lang?: string;
}

/** The Latin letter of a key, also when the keyboard is switched to Ukrainian. */
const getLetter = ({ key, code }: KeyboardEvent) => (/^[a-z]$/i.test(key) ? key : /^Key[A-Z]$/.test(code) ? code[3] : '').toUpperCase();

export const AnswerOptions: React.FC<AnswerOptionsProps> = ({ options, answer, picked, onPick, layout, lang }) => {
  const ref = useRef<HTMLDivElement>(null);
  const hasKeys = hasKeyboard();
  const question = options.join('|');
  // A new question: Tab goes on here, not at the top of the page
  useEffect(() => {
    if (hasKeys && picked === '' && isFocusLost()) ref.current?.focus({ preventScroll: true });
  }, [hasKeys, picked, question]);

  // A letter can also be typed, and the other answers have numbers
  useEffect(() => {
    if (picked !== '') return;
    const pickTyped = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as Element).closest?.('input, textarea, select') || document.querySelector('[role="dialog"]')) return;
      // Hidden while the learner looks at an earlier letter
      if (!ref.current?.offsetParent) return;
      const option = layout === 'letters' ? options.find(letter => letter === getLetter(event)) : options[Number(/^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1]) - 1];
      if (option !== undefined) onPick(option);
    };
    document.addEventListener('keydown', pickTyped);
    return () => document.removeEventListener('keydown', pickTyped);
  });

  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label="Answers" lang={lang} className={`gap-2 outline-none ${layout === 'grid' ? 'grid auto-rows-fr grid-cols-2' : layout === 'letters' ? 'grid grid-cols-4' : layout === 'column' ? 'grid auto-rows-fr' : 'flex'}`}>
      {options.map((option, i) => {
        const isRight = picked !== '' && option === answer;
        const isWrong = option === picked && !isRight;
        return (
          <button
            key={option}
            type="button"
            disabled={picked !== ''}
            onClick={() => onPick(option)}
            data-key={hasKeys && layout !== 'letters' ? i + 1 : undefined}
            className={`relative rounded-2xl border-2 font-bold ${
              layout === 'letters'
                ? 'h-16 text-[28px] leading-none'
                : layout !== 'column'
                ? 'min-h-16 min-w-0 flex-1 break-words px-1 py-1 text-[19px] leading-tight md:text-[21px]'
                : `min-h-[52px] ${hasKeys ? 'pl-9' : 'pl-4'} py-2 pr-4 text-left text-[17px] leading-snug md:text-[19px]`
            } ${
              isRight
                ? 'border-ok-ink bg-ok text-ok-ink'
                : isWrong
                  ? 'border-warn-ink bg-warn text-warn-ink'
                  : 'border-edge bg-field enabled:hover:border-accent disabled:opacity-60'
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
};
