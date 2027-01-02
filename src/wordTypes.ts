import type { PartOfSpeech } from './types/vocabulary';

/** Its steps are saved with those of the grammar topics, so the backup and "Reset progress" have them too. */
export const WORD_TYPES_ID = 'word-types';

interface WordType {
  type: PartOfSpeech;
  ukrainian: string;
  /** In easy English. Not read aloud. */
  gist: string;
  words: string;
  /** Sentences of the lists in src/data, so they are recorded already. */
  example: Marked;
}

/** A sentence and the word in it that is meant. */
interface Marked {
  text: string;
  word: string;
}

export const WORD_TYPES: readonly WordType[] = [
  { type: 'noun', ukrainian: 'іменник', gist: 'A person, a place, a thing or an idea.', words: 'dog, city, teacher, happiness', example: { text: 'My phone is dead.', word: 'phone' } },
  { type: 'verb', ukrainian: 'дієслово', gist: 'What someone does, or what happens.', words: 'go, eat, learn, be', example: { text: 'We play chess online.', word: 'play' } },
  { type: 'adjective', ukrainian: 'прикметник', gist: 'What someone or something is like.', words: 'big, happy, cold, expensive', example: { text: 'It was a cold, wet day.', word: 'cold' } },
  { type: 'adverb', ukrainian: 'прислівник', gist: 'How, when, where or how often something happens.', words: 'slowly, today, here, often', example: { text: 'Please speak more slowly.', word: 'slowly' } },
  { type: 'pronoun', ukrainian: 'займенник', gist: 'Stands in place of a noun.', words: 'I, she, them, something', example: { text: 'Someone stole my bike!', word: 'someone' } },
  { type: 'determiner', ukrainian: 'означальне слово', gist: 'Stands before a noun and says which one, whose or how many.', words: 'the, my, every, some', example: { text: 'Every vote counts.', word: 'every' } },
  { type: 'preposition', ukrainian: 'прийменник', gist: 'Stands before a noun and shows a place, a time or a link.', words: 'in, on, with, during', example: { text: 'The cat is under the car.', word: 'under' } },
  { type: 'conjunction', ukrainian: 'сполучник', gist: 'Joins words or parts of a sentence.', words: 'and, but, because, if', example: { text: 'I can swim, but I can\'t dive.', word: 'but' } },
  { type: 'number', ukrainian: 'числівник', gist: 'How many.', words: 'two, fifteen, twenty, hundred', example: { text: 'We have two lungs.', word: 'two' } },
  { type: 'interjection', ukrainian: 'вигук', gist: 'A short word for a feeling or a greeting.', words: 'wow, oh, oops, hello', example: { text: 'Wow, what a view!', word: 'wow' } },
];

export const findWordType = (type: PartOfSpeech): WordType => WORD_TYPES.find(item => item.type === type)!;

/** "a noun", "an adjective" */
export const withArticle = (type: PartOfSpeech): string => `${/^[aeiou]/.test(type) ? 'an' : 'a'} ${type}`;

/** One word, two types: the sentence decides. */
export const SAME_WORDS: readonly { word: string; uses: readonly { type: PartOfSpeech; text: string }[] }[] = [
  { word: 'help', uses: [{ type: 'noun', text: 'I need some help.' }, { type: 'verb', text: 'Let me help you.' }] },
  { word: 'light', uses: [{ type: 'noun', text: 'Turn on the light, please.' }, { type: 'adjective', text: 'This bag is really light.' }] },
  { word: 'hard', uses: [{ type: 'adjective', text: 'Marriage is hard work.' }, { type: 'adverb', text: 'We worked hard all day.' }] },
];

/** For each step: its baskets. Only words that are nearly always of this one type. */
export const BASKETS: readonly Partial<Record<PartOfSpeech, readonly string[]>>[] = [
  {
    noun: ['dog', 'city', 'teacher', 'music', 'apple', 'window', 'family', 'idea', 'kitchen', 'sister', 'happiness', 'weather'],
    verb: ['eat', 'go', 'write', 'bring', 'forget', 'learn', 'choose', 'become', 'listen', 'arrive', 'decide', 'speak'],
    adjective: ['happy', 'big', 'beautiful', 'hungry', 'tall', 'expensive', 'angry', 'dangerous', 'lazy', 'famous', 'small', 'tired'],
  },
  {
    adverb: ['slowly', 'always', 'often', 'never', 'quickly', 'carefully', 'usually', 'soon', 'already', 'again', 'sometimes', 'here'],
    pronoun: ['I', 'she', 'they', 'we', 'him', 'us', 'someone', 'nothing', 'everybody', 'them', 'me', 'myself'],
    preposition: ['with', 'from', 'at', 'into', 'during', 'without', 'of', 'between', 'among', 'towards'],
  },
  {
    determiner: ['the', 'a', 'an', 'my', 'your', 'our', 'their', 'every'],
    conjunction: ['and', 'but', 'because', 'if', 'or', 'although', 'unless'],
    number: ['two', 'seven', 'eleven', 'fifteen', 'twenty', 'forty', 'hundred'],
    interjection: ['wow', 'oh', 'oops', 'hello', 'hey', 'ouch'],
  },
];

interface TypeQuestion extends Marked {
  type: PartOfSpeech;
}

const MAIN: readonly PartOfSpeech[] = ['noun', 'verb', 'adjective', 'adverb'];

/** What type is the marked word? All sentences are in src/data. The last step asks the same word twice. */
export const QUESTIONS: readonly { options: readonly PartOfSpeech[]; tasks: readonly TypeQuestion[] }[] = [
  {
    options: MAIN,
    tasks: [
      { text: 'The water is so clear!', word: 'water', type: 'noun' },
      { text: 'We play chess online.', word: 'play', type: 'verb' },
      { text: 'It was a cold, wet day.', word: 'cold', type: 'adjective' },
      { text: 'Please speak more slowly.', word: 'slowly', type: 'adverb' },
      { text: 'My phone is dead.', word: 'phone', type: 'noun' },
      { text: 'He gave me a clear answer.', word: 'clear', type: 'adjective' },
      { text: "She's often late for school.", word: 'often', type: 'adverb' },
      { text: 'Fish live in water.', word: 'live', type: 'verb' },
    ],
  },
  {
    options: ['pronoun', 'determiner', 'preposition', 'conjunction'],
    tasks: [
      { text: 'She lives abroad.', word: 'she', type: 'pronoun' },
      { text: 'Every vote counts.', word: 'every', type: 'determiner' },
      { text: 'Our trip was fun but hectic.', word: 'but', type: 'conjunction' },
      { text: 'The cat is under the car.', word: 'under', type: 'preposition' },
      { text: 'Nothing lasts forever.', word: 'nothing', type: 'pronoun' },
      { text: "We'll be late unless we hurry.", word: 'unless', type: 'conjunction' },
      { text: 'I read during my commute.', word: 'during', type: 'preposition' },
      { text: 'Grab my hand!', word: 'my', type: 'determiner' },
    ],
  },
  {
    options: MAIN,
    tasks: [
      { text: 'I need some help.', word: 'help', type: 'noun' },
      { text: 'Let me help you.', word: 'help', type: 'verb' },
      { text: 'Turn on the light, please.', word: 'light', type: 'noun' },
      { text: 'This bag is really light.', word: 'light', type: 'adjective' },
      { text: 'My cold got worse.', word: 'cold', type: 'noun' },
      { text: "It's really cold today.", word: 'cold', type: 'adjective' },
      { text: 'This car is very fast.', word: 'fast', type: 'adjective' },
      { text: 'My dog can run very fast.', word: 'fast', type: 'adverb' },
      { text: 'Marriage is hard work.', word: 'hard', type: 'adjective' },
      { text: 'We worked hard all day.', word: 'hard', type: 'adverb' },
    ],
  },
];

/** Exercises of the page, under the names with which grammar topics save theirs. */
export const WORD_TYPE_EXERCISES = [
  { value: 'sort', label: 'Baskets' },
  { value: 'choose', label: 'In a sentence' },
] as const;
export const WORD_TYPE_STEPS = BASKETS.length + QUESTIONS.length;
