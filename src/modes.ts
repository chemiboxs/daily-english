import type { Mode } from './types/vocabulary';

interface ModeRules {
  /** Its learned entries come back for review, and Daily mix asks them. */
  isReviewed: boolean;
  /** "I know it" can be chosen. Letters and texts are few and have their own way. */
  hasKnown: boolean;
  /** The search finds its entries as words and phrases. The sentences of every kind are found. */
  isSearched: boolean;
  /** The answer is typed in "Write", and that marks it as learned. */
  isTyped: boolean;
  /** An extra: it is not in the summary and not in "Continue". */
  isExtra: boolean;
  /** Its exercises need more room on a computer. */
  isWide: boolean;
}

const USUAL: ModeRules = { isReviewed: true, hasKnown: true, isSearched: true, isTyped: false, isExtra: false, isWide: false };

/**
 * What is different for each kind of list. A new kind needs a line here, or the types are wrong. The order counts: reviews
 * ask one kind after another. What an exercise shows for a kind is in its component, and the exercises are in settings.ts.
 */
const RULES: Record<Mode, ModeRules> = {
  words: { ...USUAL, isTyped: true },
  phrases: { ...USUAL, isTyped: true },
  irregular: { ...USUAL, isTyped: true, isWide: true },
  mixups: USUAL,
  talk: USUAL,
  prepositions: USUAL,
  // Only heard and picked
  letters: { ...USUAL, isReviewed: false, hasKnown: false, isSearched: false, isExtra: true },
  // Read aloud, which is no review
  shadowing: { ...USUAL, isReviewed: false, hasKnown: false, isSearched: false },
};

export const MODES = Object.keys(RULES) as Mode[];
export const getRules = (mode: Mode): ModeRules => RULES[mode];
