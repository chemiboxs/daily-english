import React, { useState } from 'react';
import { GRAMMAR_LEVELS } from '../grammar';
import { useSound } from '../hooks/useSound';
import { grammarRoundKey, isLevelDone, loadGrammar, markLevel } from '../progress/grammar';
import { useSavedRound } from '../progress/savedRound';
import { findGap } from '../sentences';
import type { PartOfSpeech } from '../types/vocabulary';
import { shuffle } from '../utils/shuffle';
import { BASKETS, QUESTIONS, SAME_WORDS, WORD_TYPES, WORD_TYPES_ID, WORD_TYPE_EXERCISES, findWordType, withArticle } from '../wordTypes';
import { AnswerOptions } from './AnswerOptions';
import { Baskets } from './Baskets';
import { Button } from './Button';
import { Example } from './EntryCard';
import { RoundProgress } from './GrammarRoundParts';
import { GrammarSteps } from './GrammarSteps';
import { SENTENCE, Spoken, TITLE } from './GrammarTaskParts';
import { LookupHint } from './LookupWords';
import { PracticeFrame } from './PracticeFrame';
import { Segmented } from './Segmented';
import { SpeakButton } from './SpeakButton';

type Exercise = (typeof WORD_TYPE_EXERCISES)[number]['value'];
type Tab = 'explanation' | Exercise;

const capitalize = (text: string): string => text[0].toUpperCase() + text.slice(1);

const Sentence: React.FC<{ text: string; word: string; boldClass?: string }> = ({ text, word, boldClass }) => {
  const sentence = findGap(text, word);
  return sentence ? <Example sentence={sentence} boldClass={boldClass} /> : <>{text}</>;
};

const SpokenExample: React.FC<{ text: string; word: string }> = ({ text, word }) => (
  <p className="flex items-center justify-between gap-2">
    <span className="min-w-0 text-[18px] leading-snug">
      <Sentence text={text} word={word} />
    </span>
    <SpeakButton text={text} label={`Listen: ${text}`} className="-mr-2" />
  </p>
);

const Explanation: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <>
    <p className="text-[21px] font-semibold leading-snug md:text-[23px]">Every word has a type. It tells you what the word does in a sentence.</p>
    <LookupHint />
    <div className="mt-4 grid gap-2.5 md:grid-cols-2">
      {WORD_TYPES.map(({ type, ukrainian, gist, words, example }) => (
        <div key={type} className="read-card flex flex-col px-4 py-3">
          <h2 className="text-[20px] font-bold leading-tight">
            {capitalize(type)}{' '}
            <span lang="uk" className="text-[15px] font-medium text-muted">
              {ukrainian}
            </span>
          </h2>
          <p className="mt-1 leading-snug">{gist}</p>
          <p className="mb-1 text-[15px] text-muted">{words}</p>
          <div className="mt-auto">
            <SpokenExample {...example} />
          </div>
        </div>
      ))}
    </div>
    <h2 className="mb-2 mt-8 text-[19px] font-bold">One word, two types</h2>
    <p className="mb-2 leading-snug">Many words have more than one type. The sentence shows which one it is.</p>
    <div className="grid gap-2.5 md:grid-cols-2">
      {SAME_WORDS.flatMap(({ word, uses }) =>
        uses.map(({ type, text }) => (
          <div key={text} className="read-card px-4 py-3">
            <p className="text-[15px] font-semibold text-muted">
              {word}: {type}
            </p>
            <SpokenExample text={text} word={word} />
          </div>
        ))
      )}
    </div>
    <div className="mt-8">{children}</div>
  </>
);

interface RoundProps {
  level: number;
  nextStep: React.ReactNode;
  onDone: () => void;
}

const Finished: React.FC<{ level: number; right: number; total: number; nextStep: React.ReactNode; onAgain: () => void }> = ({ level, right, total, nextStep, onAgain }) => (
  <>
    <h2 className="text-[34px] font-bold leading-[1.15] md:text-[44px]">{GRAMMAR_LEVELS[level]} step done</h2>
    <p className="mb-6 mt-3 text-[19px] text-muted">
      {right} of {total} right at once.
    </p>
    <div className="flex flex-wrap gap-2.5">
      {nextStep}
      <Button variant="outline" onClick={onAgain}>
        Again
      </Button>
    </div>
  </>
);

/** Three words for each basket, other ones in the next round. */
const PER_BASKET = 3;
const createBaskets = (level: number, last: string[] = []) => ({
  items: shuffle(
    Object.entries(BASKETS[level]).flatMap(([type, words]) =>
      shuffle([...words])
        .sort((a, b) => Number(last.includes(a)) - Number(last.includes(b)))
        .slice(0, PER_BASKET)
        .map(word => ({ word, type: type as PartOfSpeech }))
    )
  ),
  position: 0,
  missed: [] as string[],
  isFinished: false,
});

const BasketsRound: React.FC<RoundProps> = ({ level, nextStep, onDone }) => {
  const [round, setRound, keepRound] = useSavedRound(grammarRoundKey(WORD_TYPES_ID, 'sort', level), BASKETS[level], () => createBaskets(level));
  const [wrong, setWrong] = useState(-1);
  const play = useSound();
  const types = Object.keys(BASKETS[level]) as PartOfSpeech[];
  const { items, position, missed, isFinished } = round;
  if (isFinished) {
    return <Finished level={level} right={items.length - missed.length} total={items.length} nextStep={nextStep} onAgain={() => setRound(createBaskets(level, items.map(({ word }) => word)))} />;
  }
  const item = position < items.length ? items[position] : undefined;
  const drop = (basket: number) => {
    if (!item) return;
    const isRight = types[basket] === item.type;
    play(isRight ? 'right' : 'wrong');
    setWrong(isRight ? -1 : basket);
    if (!isRight) return setRound({ ...round, missed: [...new Set([...missed, item.word])] });
    // The baskets stay on the screen, but "Next" is not needed for it to count
    if (position + 1 === items.length) {
      markLevel(WORD_TYPES_ID, 'sort', level);
      onDone();
    }
    keepRound({ ...round, position: position + 1 });
  };
  return (
    <>
      <RoundProgress done={position} total={items.length} />
      <h2 className={TITLE}>What type is this word?</h2>
      <p aria-live="polite" className="flex min-h-[72px] items-center text-[28px] font-bold leading-tight">
        {item ? item.word : <span className="text-ok-ink">All sorted.</span>}
      </p>
      <Baskets
        names={types.map(capitalize)}
        wrong={wrong}
        isDone={!item}
        onDrop={drop}
        columns={types.length > 3 ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-3'}
        nameClass="text-[14px] md:text-[18px]"
        listClass="gap-1"
      >
        {basket => items.slice(0, position).map(({ word, type }) => type === types[basket] && <span key={word}>{word}</span>)}
      </Baskets>
      <p role="status" className="min-h-[60px] pt-2.5 font-semibold leading-snug">
        {wrong >= 0 && (
          <>
            <span className="text-warn-ink">Not this one. </span>
            <span className="font-medium">
              {capitalize(types[wrong])}: {findWordType(types[wrong]).gist}
            </span>
          </>
        )}
      </p>
      <div className="h-12">
        {!item && (
          <Button autoFocus onClick={() => keepRound({ ...round, isFinished: true })}>
            Next
          </Button>
        )}
      </div>
    </>
  );
};

const createQuestions = (level: number) => ({ queue: shuffle(QUESTIONS[level].tasks.map((_, i) => i)), done: 0, missed: [] as number[], picked: '', isFinished: false });

/** A type that was missed comes up again at the end. */
const QuestionsRound: React.FC<RoundProps> = ({ level, nextStep, onDone }) => {
  const { options, tasks } = QUESTIONS[level];
  const [round, setRound, keepRound] = useSavedRound(grammarRoundKey(WORD_TYPES_ID, 'choose', level), QUESTIONS[level], () => createQuestions(level));
  const play = useSound();
  const { queue, done, missed, picked, isFinished } = round;
  if (isFinished) return <Finished level={level} right={tasks.length - missed.length} total={tasks.length} nextStep={nextStep} onAgain={() => setRound(createQuestions(level))} />;
  const [current] = queue;
  const { text, word, type } = tasks[current];
  const isRight = picked === type;
  const next = () => {
    play('next');
    const rest = isRight ? queue.slice(1) : [...queue.slice(1), current];
    if (rest.length === 0) {
      markLevel(WORD_TYPES_ID, 'choose', level);
      onDone();
    }
    keepRound({ ...round, queue: rest, done: done + Number(isRight), picked: '', isFinished: rest.length === 0 });
  };
  return (
    <>
      <RoundProgress done={done} total={tasks.length} />
      <h2 className={TITLE}>What type is the marked word?</h2>
      <Spoken text={text} isShown={picked !== ''}>
        <p className={SENTENCE}>
          <Sentence text={text} word={word} boldClass="rounded-md bg-finger-left px-1.5" />
        </p>
      </Spoken>
      <AnswerOptions
        layout="grid"
        options={[...options]}
        answer={type}
        picked={picked}
        onPick={option => {
          play(option === type ? 'right' : 'wrong');
          keepRound({ ...round, picked: option, missed: option === type ? missed : [...new Set([...missed, current])] });
        }}
      />
      <div role="status" className="min-h-[84px] px-0.5 pt-2.5 font-semibold leading-snug">
        {picked && (
          <>
            <span className={isRight ? 'text-ok-ink' : 'text-warn-ink'}>{isRight ? 'Correct. ' : 'Not quite. It will come up again. '}</span>
            <span className="font-medium">
              Here “{word}” is {withArticle(type)}. {findWordType(type).gist}
            </span>
          </>
        )}
      </div>
      <div className="h-12">
        {picked && (
          <Button autoFocus onClick={next}>
            Next
          </Button>
        )}
      </div>
    </>
  );
};

/** The names of the word types that stand on the word cards, with two exercises. It has no level: it is there for everyone. */
export const WordTypesApp: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [progress, setProgress] = useState(loadGrammar);
  const isDone = (exercise: Exercise, level: number) => isLevelDone(WORD_TYPES_ID, exercise, level, progress);
  const [{ tab, level }, setPlace] = useState<{ tab: Tab; level: number }>({ tab: 'explanation', level: 0 });
  /** The first step that is not finished, or the first one. */
  const open = (next: Tab, nextLevel = next === 'explanation' ? 0 : Math.max(0, GRAMMAR_LEVELS.findIndex((_, i) => !isDone(next, i)))) => {
    setPlace({ tab: next, level: nextLevel });
    document.getElementById('root')?.scrollTo(0, 0);
  };
  const getNextStep = () => {
    const steps = WORD_TYPE_EXERCISES.flatMap(({ value, label }) => GRAMMAR_LEVELS.map((name, i) => ({ value, label, name, level: i })));
    const index = steps.findIndex(step => step.value === tab && step.level === level);
    const next = [...steps.slice(index + 1), ...steps.slice(0, index)].find(step => !isDone(step.value, step.level));
    return (
      <Button takesEnter onClick={() => (next ? open(next.value, next.level) : onClose())}>
        {next ? `Next: ${next.value === tab ? next.name : next.label}` : 'Back to Grammar'}
      </Button>
    );
  };
  const props = { level, nextStep: getNextStep(), onDone: () => setProgress(loadGrammar()) };
  return (
    <PracticeFrame>
      <div className="mb-4">
        <Segmented<Tab>
          label="Exercise"
          value={tab}
          onChange={value => open(value)}
          options={[
            { value: 'explanation', label: 'Explanation' },
            ...WORD_TYPE_EXERCISES.map(({ value, label }) => ({
              value,
              label,
              progress: { done: GRAMMAR_LEVELS.filter((_, i) => isDone(value, i)).length, total: GRAMMAR_LEVELS.length },
            })),
          ]}
          isRaised
        />
      </div>
      {tab === 'explanation' ? (
        <Explanation>
          <Button takesEnter onClick={() => open('sort')}>
            Next: Baskets
          </Button>
        </Explanation>
      ) : (
        <>
          <GrammarSteps value={level} isDone={i => isDone(tab, i)} onOpen={i => open(tab, i)} />
          {tab === 'sort' ? <BasketsRound key={level} {...props} /> : <QuestionsRound key={level} {...props} />}
        </>
      )}
    </PracticeFrame>
  );
};
