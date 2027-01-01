import { explainChoice } from './mistakes';
import { VERB_FORMS, VerbSentence, pickVerbSentence, splitVariants } from './sentences';
import { IrregularVerb, VerbForm } from './types/vocabulary';
import { shuffle } from './utils/shuffle';

export interface FormQuestion {
  /** "Past" */
  label: string;
  sentence: VerbSentence;
  options: string[];
  answer: string;
  /** Why this form is needed. Older saved rounds have none. */
  reason?: string;
}

/** "put, put, put" has nothing to choose from. */
export const hasFormsToChoose = ({ base, past, participle }: IrregularVerb): boolean => base !== past || base !== participle;

const createQuestion = (verb: IrregularVerb, form: VerbForm): FormQuestion | undefined => {
  const sentence = pickVerbSentence(verb, form);
  if (!sentence) return undefined;
  const gap = sentence.parts.find(({ isGap }) => isGap)?.text.toLowerCase();
  const before = sentence.parts.slice(0, sentence.parts.findIndex(({ isGap }) => isGap)).map(({ text }) => text).join('');
  // "was" or "were", "learned" or "learnt": the one of the sentence
  const answer = splitVariants(verb[form]).find(variant => variant === gap) ?? splitVariants(verb[form])[0];
  // "has gotten" and "has got" are both right, so they are not offered together
  const alsoRight = splitVariants(verb[form]);
  const others = VERB_FORMS.map(item => splitVariants(verb[item.form])[0]).filter(option => !alsoRight.includes(option));
  return { label: VERB_FORMS.find(item => item.form === form)!.label, sentence, options: shuffle([...new Set([answer, ...others])]), answer, reason: explainChoice(before, form) };
};

/** The past and the third form in sentences. If they are the same, only one of them is asked. */
export const createFormQuestions = (verb: IrregularVerb): FormQuestion[] => {
  const forms: VerbForm[] = verb.past === verb.participle ? shuffle<VerbForm>(['past', 'participle']).slice(0, 1) : ['past', 'participle'];
  return forms.flatMap(form => createQuestion(verb, form) ?? []);
};
