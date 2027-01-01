import { dictionaries } from './dictionaries';
import { IrregularVerb, VerbForm, Word } from './types/vocabulary';
import { GapSentence, createGapFinder } from './utils/gap';
import { shuffle } from './utils/shuffle';

export const splitVariants = (form: string): string[] => form.split('/').map(variant => variant.trim().toLowerCase());

export const findGap = createGapFinder(
  dictionaries.flatMap(dictionary =>
    dictionary.mode === 'irregular'
      ? dictionary.items.map(verb => [verb.base, verb.past, verb.participle].flatMap(splitVariants))
      : []
  )
);

const pickRandom = <T>(items: T[], count: number): T[] => (items.length <= count ? items : shuffle(items).slice(0, count));

/** Random example sentences. Those with the answer itself come first, other forms of it only fill up the rest. */
export const pickSentences = (word: Word, count = 2): GapSentence[] => {
  const found = (word.phrases ?? []).flatMap(phrase => findGap(phrase, word.english) ?? []);
  const exact = pickRandom(found.filter(sentence => sentence.isExact), count);
  const others = pickRandom(found.filter(sentence => !sentence.isExact), count - exact.length);
  return [...exact, ...others];
};

export const VERB_FORMS: { form: VerbForm; label: string }[] = [
  { form: 'base', label: 'Base form' },
  { form: 'past', label: 'Past' },
  { form: 'participle', label: 'Past participle' },
];

/** "be, was, were, been", recorded with pauses between the forms. */
export const getAllForms = (verb: IrregularVerb): string =>
  VERB_FORMS.map(({ form }) => verb[form].replace(' / ', ', ')).join(', ');

export interface VerbSentence extends GapSentence {
  /** Text for the voice: "read" in the past is written as "red", or it would be read wrongly. */
  speech: string;
}

const findVerbSentences = (verb: IrregularVerb, form: VerbForm): VerbSentence[] => {
  const found = (verb.examples?.[form] ?? []).flatMap((phrase, index) => {
    const gaps = splitVariants(verb[form]).flatMap(variant => findGap(phrase, variant) ?? []);
    const gap = gaps.find(({ isExact }) => isExact) ?? gaps[0];
    return gap ? [{ ...gap, speech: verb.speechExamples?.[form]?.[index] ?? phrase }] : [];
  });
  const exact = found.filter(({ isExact }) => isExact);
  return exact.length > 0 ? exact : found;
};

/** Any of its sentences, for a question. */
export const pickVerbSentence = (verb: IrregularVerb, form: VerbForm): VerbSentence | undefined =>
  pickRandom(findVerbSentences(verb, form), 1)[0];

/** Always the same one, for the card in "New". */
export const getVerbExample = (verb: IrregularVerb, form: VerbForm): VerbSentence | undefined => findVerbSentences(verb, form)[0];
