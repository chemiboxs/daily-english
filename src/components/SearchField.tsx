import React, { useRef } from 'react';
import { canFocusField } from '../hooks/useQuietFocus';
import { Icon } from './Icon';

export const SearchField: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <input
        ref={ref}
        type="text"
        // On a phone the keyboard would cover the list
        autoFocus={canFocusField()}
        value={value}
        // The text of the last search is there after "Back": typing begins a new one
        onFocus={e => e.target.select()}
        onChange={e => onChange(e.target.value)}
        placeholder="Search in English or Ukrainian"
        aria-label="Search in English or Ukrainian"
        className="h-12 w-full rounded-xl border-2 border-edge bg-field pl-4 pr-12 text-[17px] outline-none focus:border-accent"
      />
      {value !== '' && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            ref.current?.focus();
          }}
          aria-label="Clear the search"
          className="icon-button absolute right-0.5 top-0.5 text-muted"
        >
          <Icon name="close" size={18} />
        </button>
      )}
    </div>
  );
};
