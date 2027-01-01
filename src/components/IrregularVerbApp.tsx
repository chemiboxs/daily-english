import React, { useContext, useEffect, useMemo, useRef } from 'react';
import { EntryContext } from '../context/EntryContext';
import { useFitText } from '../hooks/useFitText';
import { useSound } from '../hooks/useSound';
import { explainForm } from '../mistakes';
import { recordWrong } from '../progress/history';
import { usePending } from '../progress/pending';
import { useSavedTask } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { useJustRight } from '../hooks/useJustRight';
import { VERB_FORMS, getAllForms, pickVerbSentence } from '../sentences';
import { SentenceMode } from '../settings';
import { IrregularVerb, VerbForm } from '../types/vocabulary';
import { fitsSubject, matchesVerbForm } from '../utils/answer';
import { Button } from './Button';
import { VerbFormField } from './IrregularVerbCard';
import { LookupHint } from './LookupWords';
import { PracticeControls } from './PracticeControls';
import { SpeakButton } from './SpeakButton';

interface IrregularVerbAppProps {
  verb: IrregularVerb;
  practice: PracticeActions;
  sentenceMode: SentenceMode;
  /** The task is saved under it and stays when another tab is opened. Reviews have none. */
  taskKey?: string;
  /** A right answer waits for "Next", or not any more. */
  onRight?: (isRight: boolean) => void;
}

const FORMS = VERB_FORMS.map(({ form }) => form);
const NEW = {
  inputs: { base: '', past: '', participle: '' } as Record<VerbForm, string>,
  isWrong: false,
  isShown: false,
};

/** Chosen once per verb, so nothing changes while the learner types or looks into another tab. */
const createTask = (verb: IrregularVerb) => ({
  ...NEW,
  sentences: Object.fromEntries(FORMS.map(form => [form, pickVerbSentence(verb, form)])) as Record<VerbForm, ReturnType<typeof pickVerbSentence>>,
});

export const IrregularVerbApp: React.FC<IrregularVerbAppProps> = ({ verb, practice, sentenceMode, taskKey, onRight }) => {
  // An answer that was copied must not count after a change to the gap
  const item = useMemo(() => [verb, sentenceMode === 'full'], [verb, sentenceMode]);
  const { task, change: setState, restart } = useSavedTask(taskKey, item, () => createTask(verb));
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useFitText<HTMLHeadingElement>(verb.id);

  const { inputs, isWrong, isShown, sentences } = task;
  const isForm = (form: VerbForm) => matchesVerbForm(inputs[form], verb[form]);
  const isRight = (form: VerbForm) => !isShown && isForm(form) && fitsSubject(inputs[form], verb[form], sentences[form]);
  const isEmpty = (form: VerbForm) => inputs[form].trim() === '';
  const wrong = FORMS.filter(form => !isEmpty(form) && !isRight(form));
  const isCorrect = FORMS.every(isRight);

  const focusInput = (form: VerbForm) => formRef.current?.querySelector<HTMLInputElement>(`#verb-${form}`)?.focus();

  const moveOn = (action: () => void) => {
    restart();
    action();
    // The keyboard stays closed on phones if it was closed
    if (formRef.current?.contains(document.activeElement)) focusInput('base');
  };

  const { putOffCurrent, knowCurrent } = practice;

  const play = useSound();
  const isJustRight = useJustRight(isCorrect);
  useEffect(() => {
    if (isCorrect) play('right');
    // Only when the answer becomes right
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCorrect]);

  // The sentences have the forms in them, so they are only copied
  const copy = sentenceMode === 'full' ? practice.copyCurrent : undefined;

  const counts = isCorrect && !copy;
  useEffect(() => {
    onRight?.(counts);
    return () => onRight?.(false);
    // The function is only a setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts, verb.id]);

  const entry = useContext(EntryContext);
  const save = usePending(
    isShown || isCorrect ? () => moveOn(isShown ? practice.postponeCurrent : (copy ?? practice.learnCurrent)) : undefined
  );
  const submit = () => {
    if (isShown || isCorrect) {
      play('next');
      return save();
    }
    // An empty form is unfinished, not wrong
    if (wrong.length > 0) {
      play('wrong');
      if (entry) recordWrong(entry);
    }
    setState({ isWrong: true });
  };

  const hint =
    wrong.length === 0
      ? FORMS.every(isEmpty)
        ? 'Type the three forms first.'
        : 'Now type the other forms.'
      : wrong.every(isForm)
        ? 'I, he, she, it: was. You, we, they: were.'
        : explainForm(inputs[wrong[0]], verb, wrong[0], 'Not quite. Check the marked forms.');

  return (
    <form
      ref={formRef}
      onSubmit={e => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={e => {
        if (!(e.target instanceof HTMLInputElement)) return;
        // After the last letter it belongs to the answer, not to "Next"
        if (e.key === 'Enter' && isJustRight()) return e.preventDefault();
        // Enter in a filled input goes on to the next empty one; the Check button always checks
        const empty = FORMS.find(form => inputs[form].trim() === '');
        if (e.key === 'Enter' && !isShown && empty && e.target.value.trim() !== '') {
          e.preventDefault();
          return focusInput(empty);
        }
        // Tab moves between the three inputs, past the speaker buttons
        if (e.key !== 'Tab') return;
        const neighbour = FORMS[FORMS.findIndex(form => `verb-${form}` === (e.target as Element).id) + (e.shiftKey ? -1 : 1)];
        if (!neighbour) return;
        e.preventDefault();
        focusInput(neighbour);
      }}
    >
      <h1
        ref={titleRef}
        lang="uk"
        className="mb-3 mt-4 h-[42px] overflow-hidden break-words text-[calc(34px*var(--fit))] font-bold leading-[1.15] md:mb-5 md:mt-5 md:h-[54px] md:text-[calc(44px*var(--fit))]"
      >
        {verb.ukrainian}
      </h1>
      <div className="grid gap-4 md:grid-cols-3 md:gap-7">
        {FORMS.map(form => (
          <VerbFormField
            key={form}
            verb={verb}
            form={form}
            sentence={sentences[form]}
            value={inputs[form]}
            onChange={value => setState({ inputs: { ...inputs, [form]: value }, isWrong: false })}
            state={isShown ? 'shown' : isRight(form) ? 'correct' : isWrong && !isEmpty(form) ? 'wrong' : 'neutral'}
            sentenceMode={sentenceMode}
          />
        ))}
      </div>
      <div role="status" className="min-h-9 pt-2.5 font-semibold leading-snug">
        {isCorrect && <span className="text-ok-ink">Correct.</span>}
        {isCorrect && copy && <span className="font-medium"> Not marked as learned.</span>}
        {isShown && 'This verb will come up again.'}
        {isWrong && !isCorrect && <span className="text-warn-ink">{hint}</span>}
      </div>
      {/* On a phone the buttons need two rows, and "Next" only one */}
      <div className="mt-1.5 flex min-h-24 flex-wrap content-start items-center gap-1 md:min-h-12">
        <Button type="submit" takesEnter={isCorrect || isShown} onMouseDown={e => e.preventDefault()}>
          {isCorrect || isShown ? 'Next' : 'Check'}
        </Button>
        {isCorrect || isShown ? (
          <SpeakButton text={getAllForms(verb)} label="Listen to all three forms" className="-mr-1.5 ml-3 flex-1">
            All three forms
          </SpeakButton>
        ) : (
          <PracticeControls
            canPutOff={practice.canPutOff}
            onShowAnswer={() => setState({ ...NEW, isShown: true })}
            onPutOff={putOffCurrent && (() => moveOn(putOffCurrent))}
            onKnow={knowCurrent && (() => moveOn(knowCurrent))}
          />
        )}
      </div>
      <LookupHint />
    </form>
  );
};
