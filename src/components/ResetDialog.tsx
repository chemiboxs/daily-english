import React, { useState } from 'react';
import { Dictionary, dictionaries } from '../dictionaries';
import { SECTIONS, SectionId, countLearned, countOf, getSection, getSectionLists } from '../sections';
import { countStates } from '../progress/exercises';
import { countLevels } from '../progress/grammar';
import { WORD_TYPES_ID } from '../wordTypes';
import { countTyped } from '../progress/typing';
import { GRAMMAR } from '../grammar';
import { TYPING_IDS, hasKeyboard } from '../typing';
import { ConfirmDialog } from './ConfirmDialog';

/** They have results instead of lists. */
export type Extra = 'typing' | 'grammar';

export interface ResetOption {
  label: string;
  /** What was cleared, without "Only" and "Everything": "Words". */
  name: string;
  lists: Dictionary[];
  extras: Extra[];
  /** Also what belongs to no list, like "Continue". The summary has its own page, see ClearSummaryDialog. */
  isAll?: boolean;
}

interface ResetDialogProps {
  /** The list on the screen. */
  dictionary?: Dictionary;
  /** The section on the screen. Without a list and a section the learner chooses one. */
  section?: SectionId;
  /** What is on the screen and has no lists. */
  extra?: Extra;
  onReset: (option: ResetOption) => void;
  onCancel: () => void;
}

const EXTRAS: Record<Extra, ResetOption> = {
  grammar: { label: 'Grammar', name: 'Grammar', lists: [], extras: ['grammar'] },
  typing: { label: 'Typing', name: 'Typing', lists: [], extras: ['typing'] },
};
const ALL: ResetOption = { label: 'All progress', name: 'All progress', lists: dictionaries, extras: ['grammar', 'typing'], isAll: true };
const CLEARED: Record<Extra, string> = {
  grammar: 'All finished steps and missed rules in Grammar',
  typing: 'Your best results, tricky keys and unfinished texts in Typing',
};
const describeCleared = ({ name, extras, isAll }: ResetOption): string => {
  if (isAll) return 'Everything you learned, chose or marked as known, and all results in Grammar and Typing';
  return extras.length > 0 ? CLEARED[extras[0]] : `Everything you learned, chose or marked as known in ${name}`;
};

const countExtra = (extra: Extra): number =>
  extra === 'typing' ? countTyped(TYPING_IDS) : [...GRAMMAR.map(({ id }) => id), WORD_TYPES_ID].reduce((sum, id) => sum + countLevels(id), 0);
const describeExtra = (extra: Extra): string => `${countOf(countExtra(extra), extra === 'typing' ? 'text' : 'step')} done`;

/** "12 learned, 3 learning, 4 known" */
const describeOption = ({ lists, extras, isAll }: ResetOption): string => {
  if (extras.length > 0 && !isAll) return describeExtra(extras[0]);
  const { learned, known } = countLearned(lists);
  const learning = lists.reduce((sum, list) => sum + countStates(list).learning, 0);
  const others = extras.filter(extra => countExtra(extra) > 0).map(extra => `${EXTRAS[extra].name}: ${describeExtra(extra)}`);
  return [`${learned} learned`, learning > 0 && `${learning} learning`, `${known} known`, ...others].filter(Boolean).join(', ');
};

const getOptions = (dictionary?: Dictionary, section?: SectionId, extra?: Extra): ResetOption[] => {
  if (extra) return [EXTRAS[extra], ALL];
  if (!dictionary) {
    const sections = SECTIONS.filter(({ id }) => !section || id === section).map(({ id, title }) => ({ label: title, name: title, lists: getSectionLists(id), extras: [] }));
    return section ? [...sections, ALL] : [...sections, EXTRAS.grammar, ...(hasKeyboard() ? [EXTRAS.typing] : []), ALL];
  }
  const { id, title } = getSection(dictionary);
  const lists = getSectionLists(id);
  const own = { label: `Only “${dictionary.title}”`, name: `“${dictionary.title}”`, lists: [dictionary], extras: [] };
  return [own, ...(lists.length > 1 ? [{ label: `Everything in “${title}” (${countOf(lists.length, 'list')})`, name: title, lists, extras: [] }] : []), ALL];
};

/** Asks what to clear: what is on the screen, or a section if nothing is practiced now. */
export const ResetDialog: React.FC<ResetDialogProps> = ({ dictionary, section, extra, onReset, onCancel }) => {
  const options = getOptions(dictionary, section, extra);
  const [chosen, setChosen] = useState(dictionary || section || extra ? options[0].label : '');
  const option = options.find(({ label }) => label === chosen);

  return (
    <ConfirmDialog
      title="Reset progress?"
      message={
        option
          ? `${describeCleared(option)} will be cleared. The summary stays. This cannot be undone.`
          : 'Choose what to clear. The summary stays.'
      }
      confirmLabel={option?.isAll ? 'Reset all' : 'Reset'}
      isDisabled={!option}
      onConfirm={() => option && onReset(option)}
      onCancel={onCancel}
    >
      <fieldset className="mt-4 flex flex-col gap-2 text-left">
        <legend className={dictionary ? 'sr-only' : 'mb-2 font-bold text-ink'}>What to reset</legend>
        {options.map(own => (
          <label
            key={own.label}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2 ${
              own.label === chosen ? 'border-accent bg-accent/10' : 'border-line'
            }`}
          >
            <input
              type="radio"
              name="reset-scope"
              checked={own.label === chosen}
              onChange={() => setChosen(own.label)}
              className="h-4 w-4 shrink-0 accent-accent"
            />
            <span>
              <span className={`block font-bold ${own.isAll ? 'text-danger' : 'text-ink'}`}>{own.label}</span>
              <span className="block text-sm text-muted">{describeOption(own)}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </ConfirmDialog>
  );
};
