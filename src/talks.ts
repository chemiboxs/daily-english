import { findGap } from './sentences';
import { Talk, TalkLine, TalkSet } from './types/vocabulary';
import { SentencePart } from './utils/gap';
import { shuffle } from './utils/shuffle';
import { scramble } from './utils/wordOrder';

export type TalkStep = 'choose' | 'build' | 'write';

export interface TalkQuestion {
  step: TalkStep;
  /** Two kinds of "Choose": what the expression means, and which reply fits. */
  kind: 'meaning' | 'reply' | 'build' | 'write';
  talk: Talk;
  line: string;
  reply: string;
  /** Ukrainian of the whole reply, only for "Build". */
  ukrainian?: string;
  /** The answers of "Choose" or the words of "Build", already in random order. */
  options: string[];
}

/** The first conversation is shown in "Look", the second one is built, the others are for writing. */
const MEET = 0;
const BUILD = 1;

export const getMeetLine = (talk: Talk): TalkLine => talk.talks[MEET];

export const getReplyParts = (reply: string, english: string): SentencePart[] =>
  findGap(reply, english)?.parts ?? [{ text: reply, isGap: false }];

const ask = (talk: Talk, kind: TalkQuestion['kind'], isAgain = false): TalkQuestion => {
  if (kind === 'meaning') {
    const options = shuffle([talk.meaning, ...talk.wrongMeanings]);
    return { step: 'choose', kind, talk, ...getMeetLine(talk), ukrainian: undefined, options };
  }
  if (kind === 'reply') {
    const { line, reply, wrongReplies } = talk.choice;
    return { step: 'choose', kind, talk, line, reply, options: shuffle([reply, ...wrongReplies]) };
  }
  if (kind === 'build')
    return { step: 'build', kind, talk, ...talk.talks[BUILD], options: scramble(talk.talks[BUILD].reply) };
  const others = talk.talks.slice(BUILD + 1);
  const { line, reply } = others[isAgain ? others.length - 1 : 0];
  return { step: 'write', kind, talk, line, reply, options: [] };
};

/** Every expression once in each step. "Choose" asks for the meaning of some and for the reply with the others. */
export const createForLearning = ({ items }: TalkSet): TalkQuestion[] => [
  ...shuffle(items).map((talk, i) => ask(talk, i % 2 === 0 ? 'meaning' : 'reply')),
  ...shuffle(items).map(talk => ask(talk, 'build')),
  ...shuffle(items).map(talk => ask(talk, 'write')),
];

export const createForReview = ({ items }: TalkSet): TalkQuestion[] =>
  shuffle(items).map(talk => ask(talk, 'write', true));

/** A missed expression comes up again: in "Choose" with the other kind of question. */
export const createAgain = ({ kind, talk }: TalkQuestion): TalkQuestion =>
  ask(talk, kind === 'meaning' ? 'reply' : kind === 'reply' ? 'meaning' : kind, true);

/** "I'm crazy about it" can also be typed as "I am crazy about it". */
export const getTalkAnswers = (english: string): string[] => [
  english,
  english.replace(/^I'm\b/, 'I am').replace(/^It's\b/, 'It is'),
];
