import { LevelChoice, STUDY_LEVELS, StudyLevel, rankFrom } from './levels';
import { FindTask, FixTask, Story, Topic, Forms } from './types/grammar';
import { matchesAnswer } from './utils/answer';
import type { SentencePart } from './utils/gap';
import { findTopicProblems, findWords } from './utils/grammarSchema';

/** The order of the list, one file in src/data/grammar for each. A new topic is added here. */
const ORDER = [
  ...['articles', 'to-be', 'pronouns', 'plurals', 'quantity', 'word-order', 'imperatives', 'time-dates'],
  ...['present-simple', 'present-continuous', 'present-perfect', 'present-perfect-continuous', 'past-simple', 'past-continuous', 'past-perfect', 'future', 'future-plans', 'future-perfect'],
  ...['used-to', 'modals', 'comparisons', 'too-enough', 'to-ing', 'if-when', 'if-had', 'passive', 'reported-speech', 'relative-clauses'],
  ...['must-be', 'question-tags', 'polite-questions', 'so-such', 'both-neither'],
  ...['adverbs', 'somebody', 'myself', 'able-managed'],
  ...['if-had-known', 'i-wish', 'should-have', 'have-done'],
  ...['ing-or-to', 'passive-more', 'reporting-verbs', 'participle-clauses', 'which-clauses', 'articles-more', 'comparisons-more', 'word-building'],
  ...['about-me', 'short-messages', 'joining', 'unless-so-that', 'tell-a-story'],
  ...['what-i-need', 'although-despite', 'argument', 'careful-claims', 'formal-informal', 'between-the-lines'],
  ...['inversion', 'unreal-time', 'say-it-once', 'nouns-not-verbs', 'report-proposal', 'hear-the-tone'],
];

/** The other topics are A2. */
const TOPIC_LEVELS: Partial<Record<StudyLevel, string[]>> = {
  A1: ['articles', 'to-be', 'pronouns', 'plurals', 'quantity', 'word-order', 'imperatives', 'time-dates', 'present-simple', 'present-continuous', 'about-me'],
  B1: ['present-perfect-continuous', 'past-perfect', 'used-to', 'if-when', 'if-had', 'passive', 'reported-speech', 'relative-clauses', 'must-be', 'question-tags', 'polite-questions', 'so-such', 'both-neither', 'myself', 'able-managed', 'unless-so-that', 'tell-a-story'],
  B2: [
    ...['future-perfect', 'if-had-known', 'i-wish', 'should-have', 'have-done'],
    ...['ing-or-to', 'passive-more', 'reporting-verbs', 'participle-clauses', 'which-clauses', 'articles-more', 'comparisons-more', 'word-building'],
    ...['what-i-need', 'although-despite', 'argument', 'careful-claims', 'formal-informal', 'between-the-lines'],
  ],
  C1: ['inversion', 'unreal-time', 'say-it-once', 'nouns-not-verbs', 'report-proposal', 'hear-the-tone'],
};

const files = import.meta.glob<Topic>('./data/grammar/*.json', { eager: true, import: 'default' });

export const GRAMMAR: Topic[] = ORDER.flatMap(id => files[`./data/grammar/${id}.json`] ?? []);
for (const topic of GRAMMAR) {
  const problems = findTopicProblems(topic);
  if (problems.length > 0) console.error(`Problems in ${topic.id}:`, problems);
}

export const findTopic = (id: string | null | undefined): Topic | undefined => GRAMMAR.find(topic => topic.id === id);
export const getTopicLevel = ({ id }: Topic): StudyLevel => STUDY_LEVELS.find(level => TOPIC_LEVELS[level]?.includes(id)) ?? 'A2';
export const getTopics = (level: LevelChoice): Topic[] => GRAMMAR.filter(topic => level === 'All' || getTopicLevel(topic) === level);
/** The other topics in the order in which they are offered: those of the same level, the harder ones, the easier ones. */
export const getTopicsAfter = (topic: Topic): Topic[] => {
  const level = getTopicLevel(topic);
  const rank = (other: Topic) => rankFrom(level, getTopicLevel(other));
  return GRAMMAR.filter(({ id }) => id !== topic.id).sort((a, b) => rank(a) - rank(b));
};

/** From easy to hard. */
export const GRAMMAR_EXERCISES = [
  { value: 'sort', label: 'Sort' },
  { value: 'choose', label: 'Choose' },
  { value: 'change', label: 'Change' },
  { value: 'find', label: 'Find' },
  { value: 'fix', label: 'Fix it' },
  { value: 'story', label: 'Story' },
] as const;
export type GrammarExercise = (typeof GRAMMAR_EXERCISES)[number]['value'];
export const GRAMMAR_LEVELS = ['Easy', 'Medium', 'Hard'];
/** Not every exercise fits every topic: articles have no negative. */
export const getExercises = (topic: Topic) => GRAMMAR_EXERCISES.filter(({ value }) => topic[value]);
/** How many levels a topic has in all its exercises. */
export const getLevelCount = (topic: Topic): number => getExercises(topic).length * GRAMMAR_LEVELS.length;

/** The answer if no word is needed. */
export const NOTHING = 'nothing';

/** Puts the answers into the places of "_". */
export const fillGaps = (text: string, answers: string[]): string => {
  let next = 0;
  return text.replace(/_( ?)/g, (_, space: string) => {
    const answer = answers[next++];
    return answer === NOTHING ? '' : answer + space;
  });
};

export const toParts = (text: string, answer: string): SentencePart[] => {
  if (answer === NOTHING) return [{ text: fillGaps(text, [answer]), isGap: false }];
  const [before, after] = text.split('_');
  return [
    { text: before, isGap: false },
    { text: answer, isGap: true },
    { text: after, isGap: false },
  ].filter(part => part.text !== '');
};

/** The sentence without its mistake. */
export const getCorrected = ({ text, wrong, right }: FixTask, answer = right?.[0]): string =>
  wrong && answer ? ` ${text}`.replace(new RegExp(` ${wrong}(?=[ .,!?])`), ` ${answer}`).trim() : text;

/** The sentence with its missing word. */
export const getCompleted = ({ text, word, before }: FindTask): string => {
  const place = before ? findWords(text, before)?.[0] : undefined;
  if (!word || place === undefined) return text;
  const words = text.split(' ');
  if (/^[A-Z]/.test(word)) words[place] = words[place].toLowerCase();
  return [...words.slice(0, place), word, ...words.slice(place)].join(' ');
};

/** "I'm not" and "I am not" are the same answer. */
const expand = (text: string): string =>
  text
    .replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'")
    .replace(/[.,!?]/g, ' ')
    .replace(/\bwon't\b/gi, 'will not')
    .replace(/\b(can't|cannot)\b/gi, 'can not')
    .replace(/n't\b/gi, ' not')
    .replace(/'ll\b/gi, ' will')
    .replace(/'ve\b/gi, ' have')
    .replace(/'m\b/gi, ' am')
    .replace(/'re\b/gi, ' are')
    .replace(/'s\b/gi, ' is');

/** 's is "is" or "has", and 'd is "had" or "would": "What's he lost?" */
const readShort = (text: string): string[] => {
  const plain = text.replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'");
  return [plain, plain.replace(/'s\b/gi, ' has')].flatMap(version => [version, version.replace(/'d\b/gi, ' had'), version.replace(/'d\b/gi, ' would')]);
};

export const matchesSentence = (typed: string, accepted: string[]): boolean => {
  const answers = accepted.map(expand);
  return readShort(typed).some(version => matchesAnswer(expand(version), answers));
};

/** The lines of the table for one person: "She [is] {working} now." */
export const getFormLines = (topic: Topic, subject: string): Omit<Forms, 'subjects'> | undefined => {
  const forms = topic.explanation.forms?.find(({ subjects }) => subjects.includes(subject));
  if (!forms) return undefined;
  const inside = subject === 'I' ? subject : subject.toLowerCase();
  const put = (line: string) => line.replace(/_/g, (_, place: number) => (place === 0 ? subject : inside));
  return { positive: put(forms.positive), negative: put(forms.negative), question: put(forms.question), answer: put(forms.answer) };
};

export const getStoryLines = ({ lines }: Story): string[] => lines.map(({ text, gaps }) => fillGaps(text, gaps.map(({ answers }) => answers[0])));

/** A line of a conversation is read without its dash. */
export const toSpeech = (line: string): string => line.replace(/^— /, '');

/** "To be – am, is, are" is "To be" in a comparison. */
export const getShortTitle = (title: string): string => title.split(' – ')[0];

/** For the recordings: the sentences with a speaker button, and the other texts whose words can be tapped. Wrong sentences are never read. */
export const getTopicTexts = ({ explanation, rules, sort, choose, change = [[], [], []], find = [[], [], []], fix = [[], [], []], story }: Topic): { spoken: string[]; shown: string[] } => {
  const { gist, path = [], uses, notes, mistakes } = explanation;
  const pairs = explanation.compare?.pairs ?? [];
  return {
    spoken: [
      ...path.map(({ example }) => example),
      ...uses.flatMap(({ examples }) => examples),
      ...pairs.flatMap(({ own, other }) => [own, other]),
      ...choose.flat().map(({ text, answer }) => fillGaps(text, [answer])),
      ...change.flat().map(({ to }) => to[0]),
      ...find.flat().map(getCompleted),
      ...fix.flat().map(task => getCorrected(task)),
      ...story.flat().flatMap(getStoryLines).map(toSpeech),
    ],
    shown: [
      gist,
      ...path.map(({ when }) => when),
      ...uses.map(({ title }) => title),
      ...notes.flatMap(({ title, text }) => [title, text]),
      ...mistakes.flatMap(({ right, why }) => [right, why]),
      ...pairs.flatMap(({ ownWhy, otherWhy }) => [ownWhy, otherWhy]),
      ...Object.values(rules),
      ...sort.flatMap(({ hints }) => hints),
      ...change.flat().map(({ from }) => from),
      // An ending is no word to record: "-ing"
    ].map(text => text.replace(/-(?:ing|ed|es|s|d|er|est)\b/g, '')),
  };
};
