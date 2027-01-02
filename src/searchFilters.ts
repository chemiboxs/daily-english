import { dictionaries } from './dictionaries';
import { EntryState, getStartedIds } from './progress/exercises';
import { loadProgress } from './progress/progress';
import { SECTIONS, SectionId, getSection } from './sections';
import { SENSE_LEVELS } from './senses';
import type { ListEntry, PartOfSpeech, SenseLevel } from './types/vocabulary';
import { WORD_TOPICS, WordTopicId } from './wordTopics';
import { WORD_TYPES } from './wordTypes';

/** Words that stand only in the example sentences are in no section. */
type Place = SectionId | 'sentences';

/** Nothing chosen means everything. One of the chosen values of each filter must fit. */
export interface Filters {
  levels: SenseLevel[];
  sections: Place[];
  types: PartOfSpeech[];
  topics: WordTopicId[];
  states: EntryState[];
}

export type FilterName = keyof Filters;

export const NO_FILTERS: Filters = { levels: [], sections: [], types: [], topics: [], states: [] };

export const hasFilters = (filters: Filters): boolean => Object.values(filters).some(values => values.length > 0);

interface Option {
  value: string;
  label: string;
}

const NOT_SEARCHED: readonly SectionId[] = ['shadowing', 'alphabet'];

export const FILTER_OPTIONS: Record<FilterName, readonly Option[]> = {
  levels: SENSE_LEVELS.map(level => ({ value: level, label: level })),
  sections: [
    ...SECTIONS.filter(({ id }) => !NOT_SEARCHED.includes(id)).map(({ id, title }) => ({ value: id, label: title })),
    { value: 'sentences', label: 'Only in sentences' },
  ],
  types: WORD_TYPES.map(({ type }) => ({ value: type, label: type[0].toUpperCase() + type.slice(1) })),
  topics: WORD_TOPICS.map(({ id, name }) => ({ value: id, label: name })),
  states: [
    { value: 'new', label: 'New' },
    { value: 'learning', label: 'Learning' },
    { value: 'learned', label: 'Learned' },
    { value: 'known', label: 'Known' },
  ],
};

/** Only the entries of "Words" have a part of speech. */
export const hasWordTypes = ({ sections }: Filters): boolean => sections.length === 0 || sections.includes('words');

/** Chooses a value, or takes it away again. */
export const toggleFilter = (filters: Filters, name: FilterName, value: string): Filters => {
  const values: string[] = filters[name];
  const changed = { ...filters, [name]: values.includes(value) ? values.filter(other => other !== value) : [...values, value] };
  return hasWordTypes(changed) ? changed : { ...changed, types: [] };
};

let places: Map<string, SectionId> | undefined;
const getPlaceOf = ({ list }: ListEntry): Place => {
  places ??= new Map(dictionaries.map(dictionary => [dictionary.name, getSection(dictionary).id]));
  return (list && places.get(list)) || 'sentences';
};

/** The state of every entry that is not new, by list and id. */
const loadStates = (): Map<string, EntryState> => {
  const states = new Map<string, EntryState>();
  for (const dictionary of dictionaries) {
    const { learned, known } = loadProgress(dictionary.name);
    const add = (ids: string[], state: EntryState) => ids.forEach(id => states.set(`${dictionary.name} ${id}`, state));
    add(getStartedIds(dictionary), 'learning');
    add(known, 'known');
    add(learned, 'learned');
  }
  return states;
};

/** Says whether an entry fits. The progress is read once, so a word that is chosen to learn stays in view until the next search. */
export const createFilter = () => {
  let states: Map<string, EntryState> | undefined;
  /** Words that stand only in sentences cannot be learned, so they have no state. */
  const getState = ({ list, id }: ListEntry): EntryState | undefined => {
    states ??= loadStates();
    return list ? (states.get(`${list} ${id}`) ?? 'new') : undefined;
  };
  return (entry: ListEntry, { levels, sections, types, topics, states: wanted }: Filters): boolean => {
    const { senses = [], topics: own = [] } = entry;
    // The level and the part of speech are those of one meaning, as on the card
    const hasSense =
      (levels.length === 0 && types.length === 0) ||
      senses.some(({ level, pos }) => (levels.length === 0 || levels.includes(level)) && (types.length === 0 || (pos !== undefined && types.includes(pos))));
    if (!hasSense || (topics.length > 0 && !own.some(topic => topics.includes(topic)))) return false;
    if (sections.length > 0 && !sections.includes(getPlaceOf(entry))) return false;
    if (wanted.length === 0) return true;
    const state = getState(entry);
    return state !== undefined && wanted.includes(state);
  };
};
