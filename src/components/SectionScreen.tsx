import React, { useState } from 'react';
import { Dictionary } from '../dictionaries';
import { LevelChoice, STUDY_LEVELS } from '../levels';
import { SectionId, countLearned, countOf, getNoun, getSectionGroups } from '../sections';
import { TONES, getToneLabel, getTones } from '../tones';
import type { Tone } from '../types/vocabulary';
import { LevelSwitch, pickLevel } from './LevelSwitch';
import { ListGroup } from './ListGroup';
import { ListLink } from './ListLink';
import { Segmented } from './Segmented';

/** With so few lists nothing is gained by hiding them. */
const FEW_LISTS = 10;

/** The tones of a list: none outside Natural English. */
const getListTones = (list: Dictionary): Tone[] => (list.mode === 'phrases' ? getTones(list.items) : []);

/** Kept while the app is open: the learner comes back from a list to the same filter. */
let lastTone: Tone | 'all' = 'all';

type Group = ReturnType<typeof getSectionGroups>[number];

interface ListsProps {
  groups: Group[];
  /** The list practiced last. */
  current?: Dictionary;
  /** The list opened last: its group is open when the learner comes back. */
  opened?: Dictionary;
  onOpen: (dictionary: Dictionary) => void;
}

const count = (lists: Dictionary[]): string => {
  const { learned, known, total } = countLearned(lists);
  const done = `${(learned + known).toLocaleString('en')} of`;
  // Sets of "Everyday talk" and phrases are not the same thing
  return new Set(lists.map(getNoun)).size > 1 ? `${done} ${total.toLocaleString('en')} done` : `${done} ${countOf(total, getNoun(lists[0]))} done`;
};

/** Several groups open and close. */
const Lists: React.FC<ListsProps> = ({ groups, current, opened, onOpen }) => {
  const all = groups.flatMap(group => group.dictionaries);
  const [open, setOpen] = useState<string[]>(() => {
    if (all.length <= FEW_LISTS) return groups.map(({ name }) => name);
    // One list needs no group that opens
    const closable = groups.filter(group => group.dictionaries.length > 1);
    const used =
      closable.find(group => group.dictionaries.some(({ name }) => name === opened?.name)) ??
      closable.find(group => {
        const { learned, known, total } = countLearned(group.dictionaries);
        return learned + known < total;
      });
    return used ? [used.name] : [];
  });
  const renderList = (dictionary: Dictionary, place?: string) => (
    <ListLink
      key={dictionary.name}
      dictionary={dictionary}
      place={place ?? (getListTones(dictionary).map(getToneLabel).join(', ') || undefined)}
      isCurrent={dictionary.name === current?.name}
      onOpen={() => onOpen(dictionary)}
    />
  );

  return (
    <>
      <p className="text-[15px] font-medium text-muted">{count(all)}</p>
      {groups.map(({ name, dictionaries }) => {
        // One group would only repeat the title of the page, and one list needs no group
        if (groups.length === 1 || dictionaries.length === 1) {
          return (
            <section key={name} aria-label={name} className="rounded-2xl border-2 border-line bg-surface p-1">
              {dictionaries.map(dictionary => renderList(dictionary, groups.length === 1 || dictionary.title === name ? undefined : name))}
            </section>
          );
        }
        const isOpen = open.includes(name);
        return (
          <ListGroup
            key={name}
            name={name}
            count={count(dictionaries)}
            isOpen={isOpen}
            onToggle={() => setOpen(isOpen ? open.filter(other => other !== name) : [...open, name])}
          >
            {dictionaries.map(dictionary => renderList(dictionary))}
          </ListGroup>
        );
      })}
    </>
  );
};

interface SectionScreenProps extends Omit<ListsProps, 'groups'> {
  id: SectionId;
  /** Only its lists are shown: the chosen level, or the one of the list that was opened. */
  level: LevelChoice;
  chosenLevel: LevelChoice;
  onLevel: (level: LevelChoice) => void;
}

/** The lists of a section at one level, or all of them. */
export const SectionScreen: React.FC<SectionScreenProps> = ({ id, level: wanted, chosenLevel, onLevel, ...props }) => {
  const all = getSectionGroups(id);
  const levels = STUDY_LEVELS.filter(level => all.some(({ dictionaries }) => dictionaries.some(list => list.level === level)));
  const level = pickLevel(levels, wanted);
  const [chosenTone, setTone] = useState(lastTone);
  const tones = TONES.filter(({ value }) => all.some(({ dictionaries }) => dictionaries.some(list => getListTones(list).includes(value))));
  const tone = tones.some(({ value }) => value === chosenTone) ? chosenTone : 'all';
  const groups = all
    .map(({ name, dictionaries }) => ({ name, dictionaries: dictionaries.filter(list => (level === 'All' || list.level === level) && (tone === 'all' || getListTones(list).includes(tone))) }))
    .filter(({ dictionaries }) => dictionaries.length > 0);
  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-3 px-5 pb-8 pt-5 md:px-7 md:pt-8">
      <LevelSwitch levels={levels} value={level} chosen={chosenLevel} onChange={onLevel} />
      {tones.length > 1 && (
        <Segmented<Tone | 'all'>
          label="Tone"
          value={tone}
          onChange={value => setTone((lastTone = value))}
          options={[{ value: 'all', label: 'All' }, ...tones]}
          isRaised
        />
      )}
      <Lists key={`${level} ${tone}`} groups={groups} {...props} />
    </main>
  );
};
