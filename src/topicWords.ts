import { Dictionary } from './dictionaries';
import { LevelChoice, STUDY_LEVELS, StudyLevel } from './levels';
import { EntryState, getStartedIds } from './progress/exercises';
import { loadProgress } from './progress/progress';
import { ReviewItem } from './progress/review';
import { SECTIONS, getLevelLists } from './sections';
import type { Word } from './types/vocabulary';
import { shuffle } from './utils/shuffle';
import type { WordTopicId } from './wordTopics';

interface TopicWord {
  dictionary: Dictionary;
  word: Word;
  state: EntryState;
}

/** The entries of one section, like "Phrases". */
export interface TopicGroup {
  title: string;
  words: TopicWord[];
}

const getWords = (list: Dictionary): Word[] => (list.mode === 'words' || list.mode === 'phrases' ? list.items : []);

/** What every topic has at a level, by section. The level is the one of the list, as everywhere in the app. */
export const collectTopics = (level: LevelChoice): Map<WordTopicId, TopicGroup[]> => {
  const topics = new Map<WordTopicId, TopicGroup[]>();
  for (const { id, title } of SECTIONS) {
    for (const dictionary of getLevelLists(id, level)) {
      const words = getWords(dictionary).filter(word => word.topics);
      if (words.length === 0) continue;
      const progress = loadProgress(dictionary.name);
      const [learned, known, started] = [new Set(progress.learned), new Set(progress.known), new Set(getStartedIds(dictionary))];
      for (const word of words) {
        const state = learned.has(word.id) ? 'learned' : known.has(word.id) ? 'known' : started.has(word.id) ? 'learning' : 'new';
        for (const topic of word.topics ?? []) {
          const groups = topics.get(topic) ?? [];
          topics.set(topic, groups);
          let group = groups.find(other => other.title === title);
          if (!group) groups.push((group = { title, words: [] }));
          group.words.push({ dictionary, word, state });
        }
      }
    }
  }
  return topics;
};

/** Only the levels that have words with a topic, or with this one. */
export const getTopicLevels = (topic?: WordTopicId): StudyLevel[] =>
  STUDY_LEVELS.filter(level =>
    SECTIONS.some(({ id }) =>
      getLevelLists(id, level).some(list => getWords(list).some(({ topics }) => (topic ? topics?.includes(topic) : topics !== undefined)))
    )
  );

/** "Done" means learned or known, as everywhere. */
export const countTopicWords = (groups: TopicGroup[]): { done: number; total: number } => {
  const words = groups.flatMap(group => group.words);
  return { done: words.filter(({ state }) => state === 'learned' || state === 'known').length, total: words.length };
};

/** What the learner has chosen or learned: first the words that are not learned yet, each part in random order. */
export const getTopicPractice = (groups: TopicGroup[]): ReviewItem[] => {
  const words = groups.flatMap(group => group.words);
  return (['learning', 'learned'] as const).flatMap(wanted =>
    shuffle(words.filter(({ state }) => state === wanted)).map(({ dictionary, word }) => ({ dictionary, id: word.id }))
  );
};
