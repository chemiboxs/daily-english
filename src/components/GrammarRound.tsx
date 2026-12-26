import React from 'react';
import { markLevel, grammarRoundKey } from '../progress/grammar';
import { useSavedRound } from '../progress/savedRound';
import { GRAMMAR_LEVELS, GrammarExercise } from '../grammar';
import { Topic } from '../types/grammar';
import { shuffle } from '../utils/shuffle';
import { Button } from './Button';
import { LookupHint, LookupWords } from './LookupWords';
import { ProgressLine } from './ProgressLine';
import { ChangeQuestion, ChooseQuestion, FindQuestion, FixQuestion, SortGame, StoryQuestion } from './GrammarTasks';

interface GrammarRoundProps {
  topic: Topic;
  exercise: GrammarExercise;
  level: number;
  /** The button of the next level, exercise or topic. */
  nextStep: React.ReactNode;
  /** The level is finished, so the bars change. */
  onDone: () => void;
}

/** For each task the rules of its parts. Only a story has more than one. */
const getRules = (topic: Topic, exercise: GrammarExercise, level: number): string[][] => {
  if (exercise === 'sort') return topic.sort[level].items.map(({ basket }) => [topic.sort[level].hints[basket]]);
  if (exercise === 'story') return topic.story[level].map(({ lines }) => lines.flatMap(({ gaps }) => gaps.map(({ rule }) => topic.rules[rule])));
  return (topic[exercise]?.[level] ?? []).map(({ rule }) => [topic.rules[rule]]);
};

const MAX_RULES = 3;

/** One level of an exercise. A task that was missed comes up again at the end. */
export const GrammarRound: React.FC<GrammarRoundProps> = ({ topic, exercise, level, nextStep, onDone }) => {
  const rules = getRules(topic, exercise, level);
  const create = () => ({
    // Stories keep their order: the second one is harder
    queue: exercise === 'story' ? rules.map((_, i) => i) : shuffle(rules.map((_, i) => i)),
    done: [] as number[],
    /** Parts that were not right at once: "3 0" is the first part of the fourth task. */
    missed: [] as string[],
    /** Changes with every task, also if the same one comes up again. */
    turn: 0,
    isFinished: false,
  });
  const [round, setRound, keepRound] = useSavedRound(grammarRoundKey(topic.id, exercise, level), topic[exercise]?.[level], create);
  const { queue, done, missed, turn, isFinished } = round;
  const total = rules.flat().length;

  if (isFinished) {
    const learned = [...new Set(missed.map(key => key.split(' ').map(Number)).map(([task, part]) => rules[task][part]))].slice(0, MAX_RULES);
    return (
      <>
        <h2 className="text-[34px] font-bold leading-[1.15] md:text-[44px]">{GRAMMAR_LEVELS[level]} step done</h2>
        <p className="mb-6 mt-3 text-[19px] text-muted">
          {total - missed.length} of {total} right at once.
        </p>
        {learned.length > 0 && (
          <div className="read-card mb-6 px-4 py-3">
            <h3 className="font-bold">Look at this again</h3>
            <ul className="mt-1 flex flex-col gap-1">
              {learned.map(rule => (
                <li key={rule}>
                  <LookupWords text={rule} />
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2.5">
          {nextStep}
          <Button variant="outline" onClick={() => setRound(create())}>
            Again
          </Button>
        </div>
      </>
    );
  }

  const [current] = queue;
  const mark = () => {
    markLevel(topic.id, exercise, level);
    onDone();
  };
  const finish = () => {
    mark();
    keepRound({ ...round, isFinished: true });
  };
  const miss = (part = 0) =>
    setRound(round => {
      const key = `${current} ${part}`;
      return round.missed.includes(key) ? round : { ...round, missed: [...round.missed, key] };
    });
  const next = (isAgain: boolean) => {
    const rest = queue.slice(1);
    if (isAgain) return setRound(round => ({ ...round, queue: [...rest, current], turn: round.turn + 1 }));
    if (rest.length === 0 && exercise !== 'sort') return finish();
    // All sorted: the baskets stay on the screen, but "Next" is not needed for it to count
    if (rest.length === 0) mark();
    keepRound({ ...round, queue: rest, done: [...done, current], turn: turn + 1 });
  };
  const props = { rules: topic.rules, onNext: next };
  const key = `${current} ${turn}`;

  return (
    <>
      <div className="mb-5">
        <p className="mb-1.5 text-[15px] font-semibold text-muted">
          {done.length} of {rules.length} done
        </p>
        <ProgressLine done={done.length} total={rules.length} />
      </div>
      {exercise === 'sort' && <SortGame level={topic.sort[level]} queue={queue} done={done} onMiss={miss} onRight={() => next(false)} onFinish={finish} />}
      {exercise === 'choose' && <ChooseQuestion key={key} {...props} task={topic.choose[level][current]} onMiss={miss} />}
      {exercise === 'change' && topic.change && <ChangeQuestion key={key} {...props} task={topic.change[level][current]} onMiss={miss} />}
      {exercise === 'find' && topic.find && <FindQuestion key={key} {...props} task={topic.find[level][current]} onMiss={miss} />}
      {exercise === 'fix' && topic.fix && <FixQuestion key={key} {...props} task={topic.fix[level][current]} onMiss={miss} />}
      {/* Its parts are counted one by one */}
      {exercise === 'story' && <StoryQuestion key={key} {...props} task={topic.story[level][current]} onMiss={part => part !== undefined && miss(part)} />}
      {/* Nothing to tap there before the answer */}
      {exercise !== 'fix' && exercise !== 'find' && exercise !== 'sort' && <LookupHint />}
    </>
  );
};
