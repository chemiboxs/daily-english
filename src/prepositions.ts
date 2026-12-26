import { findGap } from './sentences';
import { Fact, PrepositionGroup, PrepositionWord } from './types/vocabulary';
import { SentencePart } from './utils/gap';
import { shuffle } from './utils/shuffle';
import { hasClearOrder, scramble } from './utils/wordOrder';

export type PrepositionStep = 'choose' | 'fact' | 'build' | 'write';

interface WordQuestion {
  step: Exclude<PrepositionStep, 'fact'>;
  word: PrepositionWord;
  phrase: string;
  parts: SentencePart[];
  /** The words of the sentence in a wrong order, only for "Build". */
  words: string[];
}

export type PrepositionQuestion = WordQuestion | { step: 'fact'; fact: Fact };

/** With one question per word the last answer would be clear without reading, so there is at least one more. */
const MIN_TAPS = 3;
const FACTS = 2;
const BUILDS = 2;

/** Gives the sentences of a group one by one, so that they repeat as late as possible. */
export const createQuestions = (group: PrepositionGroup) => {
  const unused = new Map<PrepositionWord, string[]>();

  const create = (step: WordQuestion['step'], word: PrepositionWord): PrepositionQuestion => {
    const fits = (sentence: string) => step !== 'build' || hasClearOrder(sentence);
    const left = unused.get(word) ?? [];
    // The first sentence is already known from the "Look" step
    const sentences = left.some(fits) ? left : shuffle(word.phrases.slice(1));
    const phrase = sentences.find(fits) ?? sentences[0];
    unused.set(word, sentences.filter(sentence => sentence !== phrase));
    return {
      step,
      word,
      phrase,
      parts: findGap(phrase, word.english)?.parts ?? [{ text: phrase, isGap: false }],
      words: step === 'build' ? scramble(phrase) : [],
    };
  };

  const createTaps = () => {
    const words = [...group.words];
    while (words.length < MIN_TAPS) words.push(shuffle(group.words)[0]);
    return shuffle(words).map(word => create('choose', word));
  };
  const write = () => shuffle(group.words).map(word => create('write', word));

  return {
    /** The same kind of question again, if possible with another sentence. */
    createAgain: (question: PrepositionQuestion): PrepositionQuestion =>
      question.step === 'fact' ? question : create(question.step, question.word),
    /** The whole way: easy taps first, typing last. */
    forLearning: (): PrepositionQuestion[] => [
      ...createTaps(),
      ...shuffle(group.facts)
        .slice(0, FACTS)
        .map((fact): PrepositionQuestion => ({ step: 'fact', fact })),
      ...shuffle(group.words.filter(word => word.phrases.slice(1).some(hasClearOrder)))
        .slice(0, BUILDS)
        .map(word => create('build', word)),
      ...write(),
    ],
    /** A short check of a group that is already learned. */
    forReview: write,
  };
};
