import React from 'react';
import { GRAMMAR, getShortTitle } from '../grammar';
import { MIXED_KEY, createMixedTasks, getMixedTask, markMissedRule } from '../progress/mixedGrammar';
import { useSavedRound } from '../progress/savedRound';
import { Button } from './Button';
import { ChooseQuestion, FixQuestion } from './GrammarTasks';
import { Icon } from './Icon';
import { LookupWords } from './LookupWords';
import { PracticeFrame } from './PracticeFrame';
import { ProgressLine } from './ProgressLine';

interface GrammarMixedProps {
  /** Opens the explanation of a topic. */
  onOpenTopic: (id: string) => void;
  onClose: () => void;
}

/** If a sentence changes, a round with the old one is not shown. */
const SOURCE = GRAMMAR.map(({ id, choose, fix }) => [id, choose, fix]);
const MAX_RULES = 3;

/** Questions from several topics. The topic is named only after the answer: choosing the rule is the exercise. */
export const GrammarMixed: React.FC<GrammarMixedProps> = ({ onOpenTopic, onClose }) => {
  const create = (last?: Parameters<typeof createMixedTasks>[0]) => {
    const tasks = createMixedTasks(last);
    return { tasks, queue: tasks.map((_, i) => i), done: 0, missed: [] as number[], turn: 0, isFinished: false };
  };
  const [round, setRound, keepRound] = useSavedRound(MIXED_KEY, SOURCE, create);
  const { tasks, queue, done, missed, turn, isFinished } = round;

  if (isFinished) {
    const results = [...new Set(tasks.map(({ topicId }) => topicId))].map(id => {
      const own = tasks.flatMap((task, i) => (task.topicId === id ? [i] : []));
      return { topic: GRAMMAR.find(topic => topic.id === id)!, total: own.length, right: own.filter(i => !missed.includes(i)).length };
    });
    const [weakest] = [...results].sort((a, b) => b.total - b.right - (a.total - a.right));
    const learned = [
      ...new Set(
        missed.map(i => {
          const { topic, task } = getMixedTask(tasks[i]);
          return topic.rules[task.rule];
        })
      ),
    ].slice(0, MAX_RULES);
    return (
      <PracticeFrame>
        <h2 className="text-[34px] font-bold leading-[1.15] md:text-[44px]">Mixed practice done</h2>
        <p className="mb-5 mt-3 text-[19px] text-muted">
          {tasks.length - missed.length} of {tasks.length} right at once.
        </p>
        <ul className="mb-5 flex flex-col gap-1.5">
          {results.map(({ topic, right, total }) => (
            <li key={topic.id} className="flex items-center justify-between gap-3">
              <span className="font-bold">{getShortTitle(topic.title)}</span>
              <span className={`flex items-center gap-1 whitespace-nowrap ${right === total ? 'text-ok-ink' : 'text-muted'}`}>
                {right === total && <Icon name="check" size={18} />}
                {right} of {total}
              </span>
            </li>
          ))}
        </ul>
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
          <Button takesEnter onClick={() => setRound(create(tasks))}>
            Again
          </Button>
          {missed.length > 0 ? (
            <Button variant="outline" onClick={() => onOpenTopic(weakest.topic.id)}>
              Open {getShortTitle(weakest.topic.title)}
            </Button>
          ) : (
            <Button variant="outline" onClick={onClose}>
              Back to Grammar
            </Button>
          )}
        </div>
      </PracticeFrame>
    );
  }

  const [current] = queue;
  const { topic, ...question } = getMixedTask(tasks[current]);
  const props = {
    rules: topic.rules,
    source: { title: getShortTitle(topic.title), onOpen: () => onOpenTopic(topic.id) },
    onMiss: () => {
      markMissedRule(topic.id, question.task.rule, true);
      setRound(round => (round.missed.includes(current) ? round : { ...round, missed: [...round.missed, current] }));
    },
    onNext: (isAgain: boolean) => {
      if (!isAgain && !missed.includes(current)) markMissedRule(topic.id, question.task.rule, false);
      const rest = queue.slice(1);
      keepRound(
        isAgain
          ? { ...round, queue: [...rest, current], turn: turn + 1 }
          : { ...round, queue: rest, done: done + 1, turn: turn + 1, isFinished: rest.length === 0 }
      );
    },
  };
  const key = `${current} ${turn}`;

  return (
    <PracticeFrame>
      <div className="mb-5">
        <p className="mb-1.5 text-[15px] font-semibold text-muted">
          {done} of {tasks.length} done
        </p>
        <ProgressLine done={done} total={tasks.length} />
      </div>
      {question.exercise === 'choose' ? <ChooseQuestion key={key} {...props} task={question.task} /> : <FixQuestion key={key} {...props} task={question.task} />}
    </PracticeFrame>
  );
};
