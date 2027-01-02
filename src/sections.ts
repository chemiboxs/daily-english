import { Dictionary, getGroups } from './dictionaries';
import { LevelChoice, rankFrom } from './levels';
import { loadProgress } from './progress/progress';
import { Mode } from './types/vocabulary';
import { hasFromWordStart, hasWholeWords, normalize } from './utils/search';

interface Section {
  id: string;
  title: string;
  /** One entry of its lists. */
  noun: string;
  modes: readonly Mode[];
  /** Only this group of topics.ts. The section without it gets the groups that have no section of their own. */
  group?: string;
}

/** The cards of the home screen. A new kind of list needs a new entry here and nothing else in the navigation. */
export const SECTIONS = [
  { id: 'words', title: 'Words', noun: 'word', modes: ['words'] },
  // "Everyday talk" has its own steps, but for the learner it is one more group of phrases
  { id: 'phrases', title: 'Phrases', noun: 'phrase', modes: ['talk', 'phrases'] },
  { id: 'phrasal', title: 'Phrasal Verbs', noun: 'phrasal verb', modes: ['phrases'], group: 'Phrasal Verbs' },
  { id: 'idioms', title: 'Idioms', noun: 'idiom', modes: ['phrases'], group: 'Idioms' },
  { id: 'natural', title: 'Natural English', noun: 'expression', modes: ['phrases'], group: 'Natural English' },
  { id: 'verbs', title: 'Irregular Verbs', noun: 'verb', modes: ['irregular'] },
  { id: 'prepositions', title: 'Prepositions', noun: 'group', modes: ['prepositions'] },
  { id: 'mixups', title: 'Word Traps', noun: 'group', modes: ['mixups'] },
  { id: 'shadowing', title: 'Shadowing', noun: 'text', modes: ['shadowing'] },
  { id: 'alphabet', title: 'Alphabet', noun: 'letter', modes: ['letters'] },
] as const satisfies readonly Section[];

export type SectionId = (typeof SECTIONS)[number]['id'];

const ownGroups = new Set(SECTIONS.flatMap((section: Section) => section.group ?? []));

export const getSectionGroups = (id: SectionId) => {
  const { modes, group }: Section = SECTIONS.find(section => section.id === id) ?? SECTIONS[0];
  return modes.flatMap(getGroups).filter(({ name }) => (group ? name === group : !ownGroups.has(name)));
};

export const getSectionLists = (id: SectionId): Dictionary[] => getSectionGroups(id).flatMap(group => group.dictionaries);

/** The A2 texts of Shadowing have an easier and an original version, so they are offered at B1 too, which has no texts of its own. They count only at A2. */
const isForLevel = (list: Dictionary, level: LevelChoice): boolean =>
  level === 'All' || list.level === level || (list.mode === 'shadowing' && list.level === 'A2' && level === 'B1');

export const getLevelLists = (id: SectionId, level: LevelChoice): Dictionary[] => getSectionLists(id).filter(list => isForLevel(list, level));

export const getSection = (list: Dictionary) =>
  SECTIONS.find(({ id }) => getSectionLists(id).some(({ name }) => name === list.name)) ?? SECTIONS[0];

/** Where the list is: "Words · A1", "Shadowing · Peter Pan". Texts are found by their book. */
export const getPlace = (list: Dictionary): string => {
  const { id, title } = getSection(list);
  const book = list.mode === 'shadowing' && getSectionGroups(id).find(({ dictionaries }) => dictionaries.some(({ name }) => name === list.name))?.name;
  return `${title} · ${book || list.level}`;
};

export const isFinished = (list: Dictionary): boolean => {
  const { learned, known, total } = countLearned([list]);
  return learned + known === total;
};

/** The next list of its section that is not finished: first those of its level, then the harder ones, then the easier ones. */
export const getNextList = (list: Dictionary): Dictionary | undefined => {
  const lists = getSectionLists(getSection(list).id);
  const index = lists.findIndex(({ name }) => name === list.name);
  const open = [...lists.slice(index + 1), ...lists.slice(0, index)].filter(other => !isFinished(other));
  const rank = ({ level }: Dictionary) => rankFrom(list.level, level);
  // Lists with the same rank keep their order: first the ones below it
  return open.sort((a, b) => rank(a) - rank(b))[0];
};

/** What an entry of this list is called: "idiom". */
export const getNoun = (list: Dictionary): string => (list.mode === 'talk' ? 'set' : getSection(list).noun);

/** "1 idiom", "5 idioms" */
export const countOf = (count: number, noun: string): string => `${count.toLocaleString('en')} ${noun}${count === 1 ? '' : 's'}`;

/** A letter stands in several lists, but it is counted once. */
export const countLearned = (lists: Dictionary[]): { learned: number; known: number; total: number } => {
  const [all, learned, known] = [new Set<string>(), new Set<string>(), new Set<string>()];
  for (const { name, mode, ids } of lists) {
    const progress = loadProgress(name);
    const marks = new Set(progress.learned);
    const knownMarks = new Set(progress.known);
    for (const id of ids) {
      const key = `${mode}:${id}`;
      all.add(key);
      if (marks.has(id)) learned.add(key);
      else if (knownMarks.has(id)) known.add(key);
    }
  }
  return { learned: learned.size, known: [...known].filter(key => !learned.has(key)).length, total: all.size };
};

/** Where a list is found: "Words · A1", "Everyday life", "City and transport". A section with one group shows no group. */
export const getPath = (list: Dictionary): string[] => {
  const { id, title } = getSection(list);
  const groups = getSectionGroups(id);
  const group = groups.find(({ dictionaries }) => dictionaries.some(({ name }) => name === list.name));
  return [list.mode === 'shadowing' ? title : `${title} · ${list.level}`, ...(group && groups.length > 1 ? [group.name] : []), list.title];
};

export const joinPath = (path: string[]): string => path.join(' → ');

/** Lists with a word in their name, or in the name of their group, that begins with the text. The name of a section or a level finds all its lists. */
export const searchLists = (search: string): { dictionary: Dictionary; place: string }[] => {
  const query = normalize(search);
  if (query === '') return [];
  // "go" would find every list of "Words that go together"
  const isShort = query.length < 3;
  const matches = (name: string) => (isShort ? hasWholeWords : hasFromWordStart)(normalize(name), query);
  return SECTIONS.flatMap(({ id, title }) =>
    getSectionGroups(id).flatMap(group =>
      group.dictionaries
        .filter(dictionary => normalize(title) === query || dictionary.level.toLowerCase() === query || matches(dictionary.title) || (!isShort && matches(group.name)))
        .map(dictionary => ({ dictionary, place: joinPath(getPath(dictionary).slice(0, -1)) }))
    )
  );
};

