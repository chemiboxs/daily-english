import React from 'react';
import { useJustRight } from '../hooks/useJustRight';
import { canFocusField, useQuietFocus } from '../hooks/useQuietFocus';
import { Button } from './Button';
import { Icon } from './Icon';

interface InputFieldProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  state: 'neutral' | 'wrong' | 'correct';
  /** Text of the button: "Check" or "Next". */
  action: string;
}

const STATES = {
  neutral: 'border-edge bg-field focus-within:border-accent',
  wrong: 'border-warn-ink bg-warn',
  correct: 'border-ok-ink bg-ok',
};

export const InputField: React.FC<InputFieldProps> = ({ value, onChange, onSubmit, state, action }) => {
  const isAnswered = action === 'Next';
  const inputRef = useQuietFocus<HTMLInputElement>(canFocusField());
  const isJustRight = useJustRight(state === 'correct');
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        onSubmit();
      }}
      className={`flex h-16 items-center gap-1 rounded-2xl border-2 pl-4 pr-1.5 md:pl-5 ${STATES[state]}`}
    >
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          // After the last letter it belongs to the answer, not to "Next"
          if (e.key === 'Enter' && isJustRight()) e.preventDefault();
        }}
        placeholder={isAnswered ? '' : 'Type in English'}
        aria-label="Your answer in English"
        aria-invalid={state === 'wrong'}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="go"
        className="h-full min-w-0 flex-1 bg-transparent text-[21px] font-semibold outline-none"
      />
      {value !== '' && !isAnswered && (
        <button
          type="button"
          onMouseDown={e => e.preventDefault()}
          onClick={() => onChange('')}
          aria-label="Clear"
          className="icon-button -mr-1 text-muted"
        >
          <Icon name="close" size={18} />
        </button>
      )}
      <Button type="submit" takesEnter={isAnswered} onMouseDown={e => e.preventDefault()}>
        {action}
      </Button>
    </form>
  );
};
