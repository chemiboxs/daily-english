import { Dictionary } from './dictionaries';
import { findGap } from './sentences';
import { Exercise } from './settings';
import { PrepositionGroup, Word } from './types/vocabulary';
import { GapSentence } from './utils/gap';
import { hasFormsToChoose } from './verbChoice';
import { hasClearOrder } from './utils/wordOrder';

/** Sentences of a word that have one clear order, to put together. Some words have none. */
export const findBuildSentences = ({ english, phrases = [] }: Word): GapSentence[] =>
  phrases.filter(hasClearOrder).flatMap(phrase => findGap(phrase, english) ?? []);

/** Can this word be asked in this exercise? Some have no fitting sentence. */
const FITS: Partial<Record<Exercise, (word: Word) => boolean>> = {
  build: word => findBuildSentences(word).length > 0,
};

export interface BasketItem {
  id: string;
  /** "_ Friday" */
  text: string;
  english: string;
}

export const getBasketItems = ({ words }: PrepositionGroup): BasketItem[] =>
  words.flatMap(({ english, short = [] }) => short.map(text => ({ id: `${english} ${text}`, text, english })));

const collectTargets = (dictionary: Dictionary, exercise: Exercise): string[] => {
  const fits = FITS[exercise];
  if (fits && (dictionary.mode === 'words' || dictionary.mode === 'phrases')) {
    return dictionary.items.filter(fits).map(({ id }) => id);
  }
  if (exercise === 'choose' && dictionary.mode === 'irregular') {
    return dictionary.items.filter(hasFormsToChoose).map(({ id }) => id);
  }
  if (exercise === 'baskets' && dictionary.mode === 'prepositions') {
    return dictionary.items.flatMap(getBasketItems).map(({ id }) => id);
  }
  return dictionary.ids;
};

/** The lists never change while the app is open. */
const targets = new Map<string, string[]>();

/** Everything that can be done in an exercise: the words of the list, or the phrases for the baskets. */
export const getTargets = (dictionary: Dictionary, exercise: Exercise): string[] => {
  const key = `${exercise} ${dictionary.name}`;
  const found = targets.get(key) ?? collectTargets(dictionary, exercise);
  targets.set(key, found);
  return found;
};
