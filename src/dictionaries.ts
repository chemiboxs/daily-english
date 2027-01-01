import { IrregularVerb, Letter, ListEntry, MixUp, Mode, PrepositionGroup, ShadowText, TalkSet, Word } from './types/vocabulary';
import { StudyLevel } from './levels';
import { STAGES } from './topics';
import { getDictionaryName, parseDictionary } from './utils/dictionarySchema';

interface DictionaryInfo {
  name: string;
  /** Short name: "vocabulary 1", "idioms 3", "verbs 2". */
  label: string;
  /** Name shown to the learner: "Family, numbers, colors", "Funny pictures". */
  title: string;
  /** Its number in topics.ts and in the file name, not shown. Missing if the list has no topic in topics.ts. */
  number?: number;
  level: StudyLevel;
  ids: string[];
}

export type Dictionary = DictionaryInfo &
  ({ mode: 'words' | 'phrases'; items: Word[] } | { mode: 'letters'; items: Letter[] } | { mode: 'shadowing'; items: ShadowText[] } | { mode: 'irregular'; items: IrregularVerb[] } | { mode: 'mixups'; items: MixUp[] } | { mode: 'talk'; items: TalkSet[] } | { mode: 'prepositions'; items: PrepositionGroup[] });

/** "idioms 3.phrases" -> "idioms 3", "verbs.irreg.2" -> "verbs 2" */
const getLabel = (name: string): string =>
  name.replace(/\.phrases$/, '').replace(/\.irreg(?:\.(\d+))?$/, (_, n) => (n ? ` ${n}` : ''));

const getTitle = (label: string): Pick<DictionaryInfo, 'title' | 'number' | 'level'> => {
  const [, kind, digits] = /^(.*) (\d+)$/.exec(label) ?? [];
  const number = Number(digits);
  const stage = STAGES.find(stage => stage.label === kind && number in stage.topics);
  if (!stage) return { title: label[0].toUpperCase() + label.slice(1), level: 'A1' };
  const level = typeof stage.level === 'string' ? stage.level : stage.level[number];
  if (!level) console.error(`${label} has no level in topics.ts`);
  return { title: stage.topics[number], number, level: level ?? 'A1' };
};

const files = import.meta.glob<unknown>(['./data/*.json', './withheld/shadowing-*.json'], { eager: true, import: 'default' });

export const dictionaries: Dictionary[] = Object.entries(files)
  .flatMap(([path, data]): Dictionary[] => {
    const file = path.replace(/^.*\//, '');
    const name = getDictionaryName(file);
    const parsed = parseDictionary(name, data);
    if (!parsed) return [];
    if (parsed.problems.length > 0) console.error(`Problems in ${file}:`, parsed.problems);
    if (parsed.items.length === 0) return [];
    const label = getLabel(name);
    const info = { name, label, ...getTitle(label), ids: parsed.items.map(item => item.id) };
    if (parsed.mode === 'letters') return [{ ...info, mode: parsed.mode, items: parsed.items }];
    if (parsed.mode === 'shadowing') return [{ ...info, mode: parsed.mode, items: parsed.items }];
    if (parsed.mode === 'irregular') return [{ ...info, mode: parsed.mode, items: parsed.items }];
    if (parsed.mode === 'mixups') return [{ ...info, mode: parsed.mode, items: parsed.items }];
    if (parsed.mode === 'prepositions') return [{ ...info, mode: parsed.mode, items: parsed.items }];
    if (parsed.mode === 'talk') return [{ ...info, mode: parsed.mode, items: parsed.items }];
    return [{ ...info, mode: parsed.mode, items: parsed.items }];
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

export const getDictionaries = (mode: Mode): Dictionary[] => dictionaries.filter(d => d.mode === mode);

export const getListEntries = (dictionary: Dictionary): ListEntry[] => {
  if (dictionary.mode === 'irregular') {
    return dictionary.items.map(verb => ({
      id: verb.id,
      ukrainian: verb.ukrainian,
      english: `${verb.base} / ${verb.past} / ${verb.participle}`,
      phrases: [...(verb.examples?.base ?? []), ...(verb.examples?.past ?? []), ...(verb.examples?.participle ?? [])],
    }));
  }
  if (dictionary.mode === 'mixups' || dictionary.mode === 'prepositions') {
    return dictionary.items.map(({ id, tip, words }) => ({
      id,
      tip,
      ukrainian: words.map(word => word.ukrainian).join(' / '),
      english: words.map(word => word.english).join(' / '),
      phrases: words.flatMap(word => word.phrases.slice(0, 2)),
    }));
  }
  if (dictionary.mode === 'talk') {
    return dictionary.items.map(({ id, items }) => ({
      id,
      ukrainian: items.map(talk => talk.ukrainian).join(' / '),
      english: items.map(talk => talk.english).join(' / '),
      phrases: items.flatMap(talk => talk.talks.slice(0, 2).map(({ reply }) => reply)),
    }));
  }
  if (dictionary.mode === 'shadowing') return dictionary.items.map(({ id, english, ukrainian }) => ({ id, english, ukrainian }));
  return dictionary.items;
};

/** Dictionaries of a mode in the groups of topics.ts. Those without a topic come last. */
export const getGroups = (mode: Mode): { name: string; dictionaries: Dictionary[] }[] => {
  const list = getDictionaries(mode);
  const groups = STAGES.filter(stage => stage.mode === mode).map(({ name, label, topics }) => ({
    name,
    dictionaries: list.filter(d => d.number !== undefined && d.number in topics && d.label === `${label} ${d.number}`),
  }));
  const others = list.filter(({ number }) => number === undefined);
  return [...groups, { name: 'More', dictionaries: others }].filter(
    group => group.dictionaries.length > 0
  );
};

export const findList = (name: string | null | undefined): Dictionary | undefined => dictionaries.find(list => list.name === name);

/** The entry of a list with this word, or the group with it. */
export const findEntryId = (dictionary: Dictionary, word: string): string | undefined => {
  const entries = getListEntries(dictionary);
  return (entries.find(({ english }) => english === word) ?? entries.find(({ english }) => english.split(' / ').includes(word)))?.id;
};

/** Every entry of a mode with the name of its list. An id that occurs in several dictionaries is listed once. */
export const getAllListEntries = (mode: Mode): ListEntry[] => {
  const entries = new Map<string, ListEntry>();
  for (const dictionary of getDictionaries(mode)) {
    for (const entry of getListEntries(dictionary)) {
      if (!entries.has(entry.id)) entries.set(entry.id, { ...entry, list: dictionary.name });
    }
  }
  return [...entries.values()];
};
