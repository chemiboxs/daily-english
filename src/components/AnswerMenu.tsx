import React, { useEffect, useRef, useState } from 'react';
import { useBackToClose } from '../hooks/useBackToClose';
import { SENTENCE_MODES, SentenceMode } from '../settings';
import { Icon } from './Icon';

interface AnswerMenuProps {
  value: SentenceMode;
  onChange: (value: SentenceMode) => void;
}

const MenuList: React.FC<AnswerMenuProps & { onClose: () => void }> = ({ value, onChange, onClose }) => {
  const listRef = useRef<HTMLDivElement>(null);
  useBackToClose(onClose);
  useEffect(() => listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true }), []);

  const handleKey = (e: React.KeyboardEvent) => {
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[e.key];
    if (target !== undefined) {
      e.preventDefault();
      items[(target + items.length) % items.length].focus();
    }
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <div
      ref={listRef}
      role="menu"
      aria-label="How to practice"
      onKeyDown={handleKey}
      className="absolute right-0 top-full z-20 mt-1 flex w-[min(340px,calc(100vw-2.5rem))] flex-col gap-1 rounded-2xl border border-edge bg-field p-1.5 shadow-lg"
    >
      {SENTENCE_MODES.map(mode => (
        <button
          key={mode.value}
          type="button"
          role="menuitemradio"
          aria-checked={mode.value === value}
          tabIndex={-1}
          onClick={() => {
            onChange(mode.value);
            onClose();
          }}
          className={`flex items-start gap-3 rounded-[10px] px-3 py-2.5 text-left ${mode.value === value ? 'bg-accent/15' : 'hover:bg-accent/10'}`}
        >
          <span className="mt-px text-accent">
            <Icon name={mode.icon} />
          </span>
          <span className="min-w-0 leading-snug">
            <span className="block text-[17px] font-bold text-ink">{mode.label}</span>
            <span className="block text-[15px] font-medium text-muted">{mode.help}</span>
          </span>
        </button>
      ))}
    </div>
  );
};

/** What "Write" shows of the answer. The list is drawn by the app: the one of the browser looks different on every device. */
export const AnswerMenu: React.FC<AnswerMenuProps> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [isOpen]);

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="text-button -mr-3 flex items-center gap-1.5 text-[15px]"
      >
        <span className="sr-only">How to practice: </span>
        {SENTENCE_MODES.find(mode => mode.value === value)?.label}
        <Icon name="down" size={18} />
      </button>
      {isOpen && (
        <MenuList
          value={value}
          onChange={onChange}
          onClose={() => {
            setIsOpen(false);
            buttonRef.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
};
