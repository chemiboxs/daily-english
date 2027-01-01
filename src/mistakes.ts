import { dictionaries } from './dictionaries';
import { findWord } from './lookup';
import { VERB_FORMS, splitVariants } from './sentences';
import { IrregularVerb, VerbForm, Word } from './types/vocabulary';
import { acceptedAnswers, describeWrong, matchesAnswer, matchesVerbForm } from './utils/answer';
import { countSlips, normalize } from './utils/search';

/** Short reasons after a wrong answer. They help to try again, so they never say the answer. */

const findMeaning = (text: string): string | undefined => {
  for (const dictionary of dictionaries) {
    if (dictionary.mode !== 'words' && dictionary.mode !== 'phrases') continue;
    const found = dictionary.items.find(item => matchesAnswer(text, [item.english, ...(item.alternatives ?? []), ...(item.british ?? [])]));
    if (found) return found.ukrainian;
  }
  return /^[a-z'’]{3,}$/i.test(text) ? findWord(text).ukrainian : undefined;
};

/** What is different if the typed text is one letter away. */
const describeSlip = (typed: string, answer: string): string | undefined => {
  if (answer.length < 3 || countSlips(typed, answer, 1) !== 1) return undefined;
  if (typed.replace(/[ '-]/g, '') === answer.replace(/[ '-]/g, '')) return 'The letters are right. Check the spaces and signs.';
  if (typed.length < answer.length) return 'Almost: one letter is missing.';
  if (typed.length > answer.length) return 'Almost: there is one letter too many.';
  return [...typed].sort().join('') === [...answer].sort().join('') ? 'Almost: two letters have changed places.' : 'Almost: one letter is wrong.';
};

/** For phrases: which of the words is the problem. */
const describeWords = (typed: string[], answer: string[]): string | undefined => {
  if (answer.length < 2 || typed.length < 2) return undefined;
  if ([...typed].sort().join(' ') === [...answer].sort().join(' ')) return 'The words are right, but their order is not.';
  const wrong = typed.filter((word, i) => word !== answer[i]);
  if (typed.length === answer.length && wrong.length === 1) return `Only “${wrong[0]}” is not right.`;
  return undefined;
};

/** "feel" for "feel sick" */
const isWordMissing = (typed: string, answer: string): boolean => {
  const words = answer.split(' ');
  return words.length > 1 && words.some((_, skipped) => words.filter((_, i) => i !== skipped).join(' ') === typed);
};

/** Why a typed word or phrase is wrong. `value` is what the learner typed. */
export const explainTyped = (value: string, word: Pick<Word, 'english' | 'ukrainian'> & Partial<Word>, message: string): string => {
  const own = describeWrong(value, '');
  if (own) return own;
  const typed = normalize(value);
  const answers = acceptedAnswers({ id: '', ...word }).map(normalize);
  if (answers.some(answer => isWordMissing(typed, answer))) return 'One word is missing.';
  // "dogs" for "dog"
  const { base } = findWord(value.trim());
  if (base && answers.includes(normalize(base))) return 'The word is right, but its form is not.';
  const meaning = findMeaning(value.trim());
  const translations = (text: string) => text.toLowerCase().split(/[;,/]/).map(part => part.trim());
  if (meaning) {
    return translations(meaning).some(part => translations(word.ukrainian).includes(part))
      ? `“${value.trim()}” can mean this too, but here it is another ${word.english.includes(' ') ? 'phrase' : 'word'}.`
      : `“${value.trim()}” is “${meaning}”. Try again.`;
  }
  for (const describe of [describeSlip, (text: string, answer: string) => describeWords(text.split(' '), answer.split(' '))]) {
    const found = answers.map(answer => describe(typed, answer)).find(Boolean);
    if (found) return found;
  }
  return message;
};

/** Why a typed form of a verb is wrong: another form, "goed", or a slip. */
export const explainForm = (value: string, verb: IrregularVerb, form: VerbForm, message: string): string => {
  const own = describeWrong(value, '');
  if (own) return own;
  const typed = normalize(value);
  const other = VERB_FORMS.find(item => item.form !== form && matchesVerbForm(value, verb[item.form]));
  if (other) return `“${value.trim()}” is the ${other.label.toLowerCase()}.`;
  const base = normalize(verb.base);
  if (form !== 'base' && [`${base}ed`, `${base}d`, `${base}${base.slice(-1)}ed`, `${base.slice(0, -1)}ied`].includes(typed)) return 'This verb is irregular: it does not take “-ed” here.';
  return splitVariants(verb[form]).map(variant => describeSlip(typed, normalize(variant))).find(Boolean) ?? message;
};

/** Why the sentence needs this form, if the words before the gap show it. */
export const explainChoice = (before: string, form: VerbForm): string | undefined => {
  if (form === 'past') return 'There is no “have” or “was” before it, so it is the past form.';
  if (form !== 'participle') return undefined;
  const words = before.toLowerCase().replace(/’/g, "'").match(/[a-z']+/g) ?? [];
  // "Have you ever seen", but not "It is a book written by"
  const have = words.slice(-4).reverse().find(word => /^(?:have|has|had)(?:n't)?$|'(?:ve|d)$/.test(word));
  const be = words.slice(-2).reverse().find(word => /^(?:am|is|are|was|were|be|been|being)$|^(?:is|are|was|were)n't$|'(?:s|re|m)$/.test(word));
  const helper = have ?? be;
  return helper && `After “${helper}” the past participle is needed.`;
};
