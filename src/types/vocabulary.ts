import type { WordTopicId } from '../wordTopics';

export type Mode = 'words' | 'phrases' | 'irregular' | 'mixups' | 'talk' | 'prepositions' | 'letters' | 'shadowing';

export type PartOfSpeech =
  | 'noun' | 'verb' | 'adjective' | 'adverb' | 'pronoun' | 'determiner' | 'preposition' | 'conjunction' | 'number' | 'interjection';

export type SenseLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

/** With whom an expression fits. */
export type Tone = 'formal' | 'neutral' | 'conversational';

/** One meaning of an entry. Its sources are found by scripts/content/levels.mjs. */
export interface Sense {
  /** Phrases have none. */
  pos?: PartOfSpeech;
  level: SenseLevel;
  /** No published list has a level for it: shown as "Level estimated". */
  estimated?: true;
}

export interface Word {
  id: string;
  ukrainian: string;
  english: string;
  alternatives?: string[];
  /** British variants of the word. They are accepted as answers and shown with a "(Br)" mark. */
  british?: string[];
  phrases?: string[];
  /** Explanation in easy English, for the review that asks what the phrase means. */
  meaning?: string;
  /** What it could mean if it is taken word for word. */
  wrongMeanings?: string[];
  /** One for each meaning in `ukrainian`, in the same order: meanings are separated with ";". */
  senses?: Sense[];
  /** Only in Natural English. */
  tone?: Tone;
  /** What a learner would say instead: "very good" for "pretty good". Only shown, so it needs no recording. */
  plain?: string;
  /** What it is about, the clearest first. Missing for general words like "however". */
  topics?: WordTopicId[];
}

/** A letter with its name in Ukrainian letters. */
export interface Letter extends Word {
  tip?: string;
  /** What the voice says. A change needs new recordings. */
  speech: string;
}

/** A part of a book for shadowing, in two versions. Each piece is a sentence, or half of a very long one. */
export interface ShadowText {
  id: string;
  /** The title. */
  english: string;
  ukrainian: string;
  /** The author, the book and the year. Our own texts have none. */
  source?: string;
  easy: string[];
  /** Word for word as in the book. */
  original: string[];
}

export type VerbForm = 'base' | 'past' | 'participle';

export interface IrregularVerb {
  id: string;
  ukrainian: string;
  base: string;
  past: string;
  participle: string;
  speech?: Partial<Record<VerbForm, string>>;
  examples?: Partial<Record<VerbForm, string[]>>;
  speechExamples?: Partial<Record<VerbForm, string[]>>;
}

export interface MixUpWord {
  english: string;
  ukrainian: string;
  /** Every sentence has the word exactly once, and no other word of its group fits there. */
  phrases: string[];
  /** Text for the voice if it could read the single word wrongly: "to live", not "live" as in "live music". */
  speech?: string;
}

/** Words that are easy to confuse: "ship" and "sheep". They are learned together. */
export interface MixUp {
  id: string;
  /** How to tell them apart, in Ukrainian. */
  tip: string;
  /** What is read in the listening step: words that sound the same need a whole sentence. Missing if sound is no help. */
  listen?: 'word' | 'sentence';
  words: MixUpWord[];
}

export interface PrepositionWord extends MixUpWord {
  /** For the baskets, with "_" in place of the preposition: "_ Friday", "listen _". All words of a group have them, or none. */
  short?: string[];
}

/** A true or false statement in correct English. */
export interface Fact {
  text: string;
  isTrue: boolean;
  /** What is true instead, for a false one. */
  right?: string;
}

/** Prepositions that are learned together: "at", "on" and "in" for time. */
export interface PrepositionGroup {
  id: string;
  /** The rule, in Ukrainian. */
  tip: string;
  words: PrepositionWord[];
  facts: Fact[];
}

export interface TalkLine {
  line: string;
  reply: string;
  ukrainian?: string;
}

/** An expression for a conversation: "Fair enough". */
export interface Talk {
  english: string;
  ukrainian: string;
  /** When to use it, in Ukrainian. */
  tip?: string;
  /** Explanation in easy English, and what it could mean if it is taken word for word. */
  meaning: string;
  wrongMeanings: string[];
  /** A situation in which only one of the replies fits. */
  choice: TalkLine & { situation: string; wrongReplies: string[] };
  /** At least three. Every reply has the expression exactly once; the second one also has a translation. */
  talks: TalkLine[];
}

/** Expressions that are learned together, because each of them is a wrong answer for the others. */
export interface TalkSet {
  id: string;
  items: Talk[];
}

/** A row of the word list windows. */
export interface ListEntry extends Word {
  /** Name of its list, for the search. */
  list?: string;
  /** For a word that only stands in example sentences: whose example each sentence is. */
  examplesOf?: Record<string, { list: string; english: string }>;
  /** How to tell the words of a mix-up apart. */
  tip?: string;
  /** The recorded text if it is not `english`: "kyiv" for "Kyiv". */
  speech?: string;
}
