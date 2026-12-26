/** One of the related forms: `_` stands for the person, [helper verb] and {verb} are colored. */
export interface Forms {
  subjects: string[];
  positive: string;
  negative: string;
  question: string;
  answer: string;
}

export interface GrammarExplanation {
  /** When the topic is used, in one sentence. */
  gist: string;
  /** The same sentence in two languages, if the difference is the point. {is} is colored. */
  same?: { ukrainian: string; english: string };
  /** Questions that lead to the right word. */
  path?: { when: string; word: string; example: string }[];
  /** Places on a line from 0 (past) to 100 (future). "Now" is at 67. */
  line?: { dots?: number[]; span?: [number, number] };
  uses: { title: string; examples: string[] }[];
  forms?: Forms[];
  notes: { title: string; text: string }[];
  signals?: string[];
  mistakes: { wrong: string; right: string; why: string }[];
  /** With another topic, or two words of this one. */
  compare?: { with?: string; names?: [string, string]; pairs: { own: string; ownWhy: string; other: string; otherWhy: string }[] };
  /** Where more of it is learned: a topic or a section of the home screen. */
  links?: { topic?: string; section?: string; text: string }[];
}

/** `_` stands for the name of the basket, if it belongs to the text. */
export interface SortLevel {
  title: string;
  baskets: [string, string];
  /** Shown after a wrong tap: why the item belongs to this basket. */
  hints: [string, string];
  items: { text: string; basket: 0 | 1 }[];
}

/** `rule` is always a key of `rules`. "nothing" is an answer too: no word is needed. */
export interface ChooseTask {
  /** With "_" for the answer. */
  text: string;
  answer: string;
  rule: string;
  wrong: { text: string; rule: string }[];
}

export interface ChangeTask {
  /** "start": the same with another beginning. "imagine": with "if". "report": what somebody said. "join": one sentence from two. */
  task: 'positive' | 'negative' | 'question' | 'ask' | 'start' | 'imagine' | 'report' | 'join';
  from: string;
  /** For "ask": the part of the sentence to ask about. For "start": the part to begin with. */
  about?: string;
  /** What is accepted. The first one is shown and read aloud. */
  to: string[];
  /** Words that do not belong to the answer. With them it is put together from tiles, without them it is typed. */
  extra?: string[];
  rule: string;
}

/** The sentence without one word, and the word it stands before. Without `word` nothing is missing. */
export interface FindTask {
  text: string;
  word?: string;
  before?: string;
  rule: string;
}

/** Without `wrong` the sentence has no mistake. */
export interface FixTask {
  text: string;
  /** One word, or several that stand together: "am agree". */
  wrong?: string;
  right?: string[];
  rule: string;
}

export interface StoryGap {
  /** Shown after the gap: "not / work". */
  verb?: string;
  answers: string[];
  rule: string;
}

export interface Story {
  title: string;
  /** Chosen from a menu instead of typed. */
  options?: string[];
  /** With "_" for each gap. */
  lines: { text: string; gaps: StoryGap[] }[];
}

type Levels<T> = [T, T, T];

export interface Topic {
  id: string;
  title: string;
  /** "Tenses": its heading in the list. */
  group: string;
  /** "Past": a smaller heading in the group. */
  part?: string;
  example: string;
  /** Other words that find it in the search. */
  keywords: string;
  /** Shown in the list if there is no line. */
  badge?: string[];
  explanation: GrammarExplanation;
  rules: Record<string, string>;
  sort: Levels<SortLevel>;
  choose: Levels<ChooseTask[]>;
  change?: Levels<ChangeTask[]>;
  find?: Levels<FindTask[]>;
  fix?: Levels<FixTask[]>;
  story: Levels<Story[]>;
}
