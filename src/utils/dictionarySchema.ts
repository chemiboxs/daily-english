import { PARTS_OF_SPEECH, SENSE_LEVELS, splitMeanings } from '../senses';
import { TONES } from '../tones';
import { MAX_TOPICS, isWordTopicId } from '../wordTopics';
import type { IrregularVerb, Letter, MixUp, Mode, PrepositionGroup, ShadowText, TalkSet, Word } from '../types/vocabulary';

/** Used by the app when it loads the JSON files and by vite.config.ts, where any problem fails the build. */
export type ParsedDictionary =
  | { mode: 'words' | 'phrases'; items: Word[]; problems: string[] }
  | { mode: 'letters'; items: Letter[]; problems: string[] }
  | { mode: 'shadowing'; items: ShadowText[]; problems: string[] }
  | { mode: 'irregular'; items: IrregularVerb[]; problems: string[] }
  | { mode: 'mixups'; items: MixUp[]; problems: string[] }
  | { mode: 'talk'; items: TalkSet[]; problems: string[] }
  | { mode: 'prepositions'; items: PrepositionGroup[]; problems: string[] };

/**
 * "prepositions-1.json" -> "prepositions 1", "phrasal-verbs-2.phrases.json" -> "phrasal verbs 2.phrases".
 * Progress in the browser is saved under these names, so they must never change.
 */
export const getDictionaryName = (file: string): string =>
  file.replace(/\.json$/, '').replace(/-(?=\d)/, ' ').replace(/^phrasal-verbs/, 'phrasal verbs');

export const getDictionaryMode = (name: string): Mode | null => {
  if (name.includes('.irreg')) return 'irregular';
  if (name.includes('.phrases')) return 'phrases';
  if (name.includes('vocabulary')) return 'words';
  if (name.includes('mix-ups')) return 'mixups';
  if (name.startsWith('talk ')) return 'talk';
  if (name.startsWith('prepositions ')) return 'prepositions';
  if (name.startsWith('alphabet ')) return 'letters';
  if (name.startsWith('shadowing ')) return 'shadowing';
  return null;
};

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isOptionalText = (value: unknown) => value === undefined || typeof value === 'string';
const isOptionalTextList = (value: unknown) => value === undefined || (Array.isArray(value) && value.every(isText));
const isOptionalPerForm = (value: unknown, check: (form: unknown) => boolean) =>
  value === undefined || (isFields(value) && ['base', 'past', 'participle'].every(form => check(value[form])));

const isSense = (sense: unknown): boolean =>
  isFields(sense) &&
  (SENSE_LEVELS as readonly unknown[]).includes(sense.level) &&
  (sense.pos === undefined || (PARTS_OF_SPEECH as readonly unknown[]).includes(sense.pos)) &&
  (sense.estimated === undefined || sense.estimated === true);

/** As many as the prompt has meanings. */
const isOptionalSenses = (senses: unknown, ukrainian: string): boolean =>
  senses === undefined || (Array.isArray(senses) && senses.length === splitMeanings(ukrainian).length && senses.every(isSense));

/** None is a missing field, not an empty list. */
const isOptionalTopics = (topics: unknown): boolean =>
  topics === undefined ||
  (Array.isArray(topics) && topics.length > 0 && topics.length <= MAX_TOPICS && topics.every(isWordTopicId) && new Set(topics).size === topics.length);

const isWord = (item: unknown): item is Word =>
  isFields(item) &&
  isText(item.id) &&
  isText(item.ukrainian) &&
  isText(item.english) &&
  isOptionalTextList(item.alternatives) &&
  isOptionalTextList(item.british) &&
  isOptionalTextList(item.phrases) &&
  isOptionalText(item.meaning) &&
  isOptionalTextList(item.wrongMeanings) &&
  isOptionalSenses(item.senses, item.ukrainian) &&
  (item.tone === undefined || TONES.some(({ value }) => value === item.tone)) &&
  (item.plain === undefined || isText(item.plain)) &&
  isOptionalTopics(item.topics);

const isLetter = (item: unknown): item is Omit<Letter, 'speech'> =>
  isFields(item) && isOptionalText(item.tip) && isWord(item) && /^[A-Z]$/.test(item.english);

const isVerb = (item: unknown): item is IrregularVerb =>
  isFields(item) &&
  isText(item.id) &&
  isText(item.ukrainian) &&
  isText(item.base) &&
  isText(item.past) &&
  isText(item.participle) &&
  isOptionalPerForm(item.speech, isOptionalText) &&
  isOptionalPerForm(item.examples, isOptionalTextList) &&
  isOptionalPerForm(item.speechExamples, isOptionalTextList);

const isMixUp = (item: unknown): item is MixUp =>
  isFields(item) &&
  isText(item.id) &&
  isText(item.tip) &&
  (item.listen === undefined || item.listen === 'word' || item.listen === 'sentence') &&
  Array.isArray(item.words) &&
  item.words.length > 1 &&
  item.words.every(
    word =>
      isFields(word) &&
      isText(word.english) &&
      isText(word.ukrainian) &&
      isOptionalText(word.speech) &&
      Array.isArray(word.phrases) &&
      word.phrases.length > 1 &&
      word.phrases.every(isText)
  );

const isTextList = (value: unknown, atLeast: number): value is string[] =>
  Array.isArray(value) && value.length >= atLeast && value.every(isText);

const isShadowText = (item: unknown): item is ShadowText =>
  isFields(item) &&
  isText(item.id) &&
  isText(item.english) &&
  isText(item.ukrainian) &&
  (item.source === undefined || isText(item.source)) &&
  isTextList(item.easy, 2) &&
  isTextList(item.original, 2);

/** The reply must contain the expression exactly once, or there is no gap to fill. */
const isTalkLine = (value: unknown, english: string): boolean =>
  isFields(value) &&
  isText(value.line) &&
  isText(value.reply) &&
  isOptionalText(value.ukrainian) &&
  value.reply.toLowerCase().split(english.toLowerCase()).length === 2;

const isTalk = (item: unknown): boolean => {
  if (!isFields(item) || !isText(item.english)) return false;
  const { english, choice, talks } = item;
  return (
    isText(item.ukrainian) &&
    isOptionalText(item.tip) &&
    isText(item.meaning) &&
    isTextList(item.wrongMeanings, 2) &&
    isTalkLine(choice, english) &&
    isFields(choice) &&
    isText(choice.situation) &&
    isTextList(choice.wrongReplies, 2) &&
    Array.isArray(talks) &&
    talks.length > 2 &&
    talks.every(talk => isTalkLine(talk, english)) &&
    isText(talks[1].ukrainian)
  );
};

const isTalkSet = (item: unknown): item is TalkSet =>
  isFields(item) && isText(item.id) && Array.isArray(item.items) && item.items.length > 1 && item.items.every(isTalk);

const countPlaces = (phrase: string, word: string): number =>
  ` ${phrase.toLowerCase().replace(/[^\p{L}\d'’-]+/gu, ' ')} `.split(` ${word} `).length - 1;

/** Every sentence has the preposition exactly once. The first is for "Meet", the others for the three exercises. */
const isPrepositionWord = (word: unknown): boolean =>
  isFields(word) &&
  isText(word.english) &&
  isText(word.ukrainian) &&
  isTextList(word.phrases, 4) &&
  word.phrases.every(phrase => countPlaces(phrase, word.english as string) === 1) &&
  (word.short === undefined || (isTextList(word.short, 3) && word.short.every(text => text.split('_').length === 2)));

const isFact = (fact: unknown): boolean =>
  isFields(fact) && isText(fact.text) && typeof fact.isTrue === 'boolean' && (fact.isTrue || isText(fact.right));

const isPrepositionGroup = (item: unknown): item is PrepositionGroup =>
  isFields(item) &&
  isText(item.id) &&
  isText(item.tip) &&
  Array.isArray(item.words) &&
  item.words.length > 1 &&
  item.words.every(isPrepositionWord) &&
  new Set(item.words.map(word => word.short === undefined)).size === 1 &&
  Array.isArray(item.facts) &&
  item.facts.length > 1 &&
  item.facts.every(isFact);

/** Keeps valid items with unique ids and describes everything it had to drop. */
const keepValid = <T extends { id: string }>(
  data: unknown,
  isValid: (item: unknown) => item is T,
  problems: string[],
): T[] => {
  if (!Array.isArray(data)) {
    problems.push('the file must contain a list');
    return [];
  }
  const ids = new Set<string>();
  return data.filter((item: unknown, index): item is T => {
    if (!isValid(item)) {
      problems.push(`entry ${index + 1} has a missing or invalid field: ${JSON.stringify(item)?.slice(0, 100)}`);
      return false;
    }
    if (ids.has(item.id)) {
      problems.push(`id "${item.id}" is used more than once`);
      return false;
    }
    ids.add(item.id);
    return true;
  });
};

/** Two entries with the same Ukrainian prompt must accept each other's answer, or a correct answer gets rejected. */
const findAmbiguousPrompts = (words: Word[], problems: string[]) => {
  const byPrompt = new Map<string, Word[]>();
  for (const word of words) {
    const prompt = word.ukrainian.trim().toLowerCase();
    byPrompt.set(prompt, [...(byPrompt.get(prompt) ?? []), word]);
  }
  for (const group of byPrompt.values()) {
    for (const word of group) {
      for (const other of group) {
        if (other.english !== word.english && !word.alternatives?.includes(other.english)) {
          problems.push(`"${word.ukrainian}" (id ${word.id}) must list "${other.english}" in its alternatives`);
        }
      }
    }
  }
};

export const parseDictionary = (name: string, data: unknown): ParsedDictionary | null => {
  const mode = getDictionaryMode(name);
  if (!mode) return null;
  const problems: string[] = [];
  if (mode === 'letters') {
    const letters = keepValid(data, isLetter, problems);
    return { mode, items: letters.map(item => ({ ...item, speech: item.english })), problems };
  }
  if (mode === 'shadowing') return { mode, items: keepValid(data, isShadowText, problems), problems };
  if (mode === 'irregular') return { mode, items: keepValid(data, isVerb, problems), problems };
  if (mode === 'mixups') return { mode, items: keepValid(data, isMixUp, problems), problems };
  if (mode === 'prepositions') return { mode, items: keepValid(data, isPrepositionGroup, problems), problems };
  if (mode === 'talk') return { mode, items: keepValid(data, isTalkSet, problems), problems };
  const items = keepValid(data, isWord, problems);
  findAmbiguousPrompts(items, problems);
  return { mode, items, problems };
};
