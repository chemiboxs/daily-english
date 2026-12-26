import React, { useState } from 'react';
import { countTyped, getBestSpeed, isTyped, loadRun, loadTrickyKeys, loadTyping, loadTypingLevel } from '../progress/typing';
import { countOf } from '../sections';
import { TYPING_TEXTS, TypingText } from '../typing';
import { Button } from './Button';
import { Icon } from './Icon';
import { ListGroup } from './ListGroup';

interface TypingScreenProps {
  /** The text opened last. */
  currentId?: string;
  onOpen: (id: string) => void;
  onPracticeKeys: (letters: string[]) => void;
}

const BOOKS = [...new Set(TYPING_TEXTS.map(({ book }) => book))].map(name => ({ name, texts: TYPING_TEXTS.filter(({ book }) => book === name) }));

/** The texts to type by book, with the best speed of each. */
export const TypingScreen: React.FC<TypingScreenProps> = ({ currentId, onOpen, onPracticeKeys }) => {
  const results = loadTyping();
  const level = loadTypingLevel();
  const tricky = loadTrickyKeys();
  const countDone = (texts: TypingText[]) => countTyped(texts.map(({ text }) => text.id), results);
  const describe = (texts: TypingText[]) => `${countDone(texts)} of ${countOf(texts.length, 'text')} done`;
  /** The book of the text opened last, or the first one that is not finished. */
  const [open, setOpen] = useState<string[]>(() => {
    const used = BOOKS.find(({ texts }) => texts.some(({ text }) => text.id === currentId)) ?? BOOKS.find(({ texts }) => countDone(texts) < texts.length);
    return used ? [used.name] : [];
  });
  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-3 px-5 pb-8 pt-5 md:px-7 md:pt-8">
      <p className="text-[15px] font-medium text-muted">
        {describe(TYPING_TEXTS)}
      </p>
      {tricky.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-line/60 px-4 py-3">
          <div>
            <h2 className="text-[17px] font-bold">Tricky keys: {tricky.map(letter => letter.toUpperCase()).join(', ')}</h2>
            <p className="text-[15px] text-muted">From your last texts</p>
          </div>
          <Button onClick={() => onPracticeKeys(tricky)}>Practice, 1 minute</Button>
        </section>
      )}
      {BOOKS.map(({ name, texts }) => {
        const isOpen = open.includes(name);
        return (
          <ListGroup
            key={name}
            name={name}
            count={describe(texts)}
            isOpen={isOpen}
            onToggle={() => setOpen(isOpen ? open.filter(other => other !== name) : [...open, name])}
          >
            {texts.map(({ title, text }) => {
              const speed = getBestSpeed(text.id, results);
              const { piece } = loadRun(text.id, level, text[level]);
              const isCurrent = text.id === currentId;
              return (
                <button
                  key={text.id}
                  type="button"
                  aria-current={isCurrent || undefined}
                  onClick={() => onOpen(text.id)}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-[10px] px-3 py-1.5 text-left text-[17px] leading-snug hover:bg-accent/10 ${
                    isCurrent ? 'bg-accent/10 font-bold' : ''
                  }`}
                >
                  <span className="min-w-0 flex-1">{title}</span>
                  <span className="flex shrink-0 items-center gap-1 text-[15px] font-medium text-muted">
                    {isTyped(text.id, results) && (
                      <span className="text-ok-ink">
                        <Icon name="check" size={18} />
                      </span>
                    )}
                    {piece > 0 ? `${piece} of ${text[level].length} sentences` : speed !== undefined && `${speed} characters a minute`}
                  </span>
                </button>
              );
            })}
          </ListGroup>
        );
      })}
    </main>
  );
};

/** The address can be opened on a phone too. */
export const NoKeyboard: React.FC = () => (
  <main className="mx-auto max-w-[720px] px-5 py-8 text-[17px] md:px-7">Typing needs a real keyboard. Open it on a computer.</main>
);
