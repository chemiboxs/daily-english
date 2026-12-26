import React from 'react';
import { useFitText } from '../hooks/useFitText';
import { canFocusField, useQuietFocus } from '../hooks/useQuietFocus';
import { VERB_FORMS, VerbSentence } from '../sentences';
import { SentenceMode } from '../settings';
import { IrregularVerb, VerbForm } from '../types/vocabulary';
import { SentenceText } from './SentenceText';
import { SpeakButton } from './SpeakButton';

interface VerbFormFieldProps {
  verb: IrregularVerb;
  form: VerbForm;
  /** With a gap for this form. */
  sentence?: VerbSentence;
  value: string;
  onChange: (value: string) => void;
  state: 'neutral' | 'wrong' | 'correct' | 'shown';
  sentenceMode: SentenceMode;
}

const STATES = {
  neutral: 'border-edge bg-field focus:border-accent',
  shown: 'border-edge bg-field focus:border-accent',
  wrong: 'border-warn-ink bg-warn',
  correct: 'border-ok-ink bg-ok',
};

/** One form of the verb: its sentence with a gap and the input for it. */
export const VerbFormField: React.FC<VerbFormFieldProps> = ({ verb, form, sentence, value, onChange, state, sentenceMode }) => {
  const answer = state === 'correct' || state === 'shown' ? state : 'hidden';
  const boxRef = useFitText<HTMLParagraphElement>(`${verb.id} ${sentenceMode} ${answer}`);
  const inputRef = useQuietFocus<HTMLInputElement>(form === 'base' && canFocusField());
  const id = `verb-${form}`;
  const label = VERB_FORMS.find(item => item.form === form)?.label;

  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="font-bold">
          {label}
          {state === 'shown' && <span className="text-accent">: {verb[form]}</span>}
        </label>
        {sentence && (
          <SpeakButton text={sentence.speech} label={`Listen to the sentence: ${label}`} className="-my-2.5 -mr-1.5" />
        )}
      </div>
      <p
        ref={boxRef}
        className="mt-1.5 h-[54px] overflow-y-auto text-[calc(18px*var(--fit))] leading-[1.45] md:h-[90px] md:text-[calc(20px*var(--fit))]"
      >
        {sentence && <SentenceText parts={sentence.parts} mode={sentenceMode} answer={answer} />}
      </p>
      <input
        ref={inputRef}
        id={id}
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        aria-invalid={state === 'wrong'}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        className={`mt-2 h-[52px] w-full rounded-[14px] border-2 px-4 text-[19px] font-semibold outline-none ${STATES[state]}`}
      />
    </div>
  );
};
