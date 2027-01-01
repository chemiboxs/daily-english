import React, { useState } from 'react';
import { useSound } from '../hooks/useSound';
import { usePending } from '../progress/pending';
import { NOTHING, fillGaps, getCompleted, getCorrected, getStoryLines, matchesSentence, toParts, toSpeech } from '../grammar';
import { ChangeTask, ChooseTask, FindTask, FixTask, SortLevel, Story } from '../types/grammar';
import { describeWrong } from '../utils/answer';
import { shuffle } from '../utils/shuffle';
import { findWords } from '../utils/grammarSchema';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { InputField } from './InputField';
import { LookupWords } from './LookupWords';
import { SentenceBuilder, describeWrongOrder } from './SentenceBuilder';
import { SentenceText } from './SentenceText';
import { SpeakButton } from './SpeakButton';

export interface TaskProps<T> {
  task: T;
  rules: Record<string, string>;
  /** In mixed practice: the topic, which is named after the answer. */
  source?: { title: string; onOpen: () => void };
  /** Something was not right at once. A story has several parts. */
  onMiss: (part?: number) => void;
  onNext: (isAgain: boolean) => void;
}

type Result = 'correct' | 'wrong' | 'shown' | null;

const TITLE = 'mb-2 text-[19px] font-bold';
const SENTENCE = 'min-w-0 text-[22px] leading-normal [text-wrap:pretty] md:text-[25px]';

/** What was wrong or right, and the rule behind it. */
const Feedback: React.FC<{ result?: Result; message?: string; rule?: string; source?: TaskProps<unknown>['source'] }> = ({ result, message, rule, source }) => (
  <div role="status" className={`px-0.5 pt-2.5 font-semibold leading-snug ${source ? 'min-h-[128px]' : 'min-h-[84px]'}`}>
    {source && result && (
      <span className="mb-1 flex flex-wrap items-center gap-x-3">
        <span className="rounded-md bg-finger-left px-2 text-[15px] font-bold">{source.title}</span>
        <button type="button" onClick={source.onOpen} className="text-button">
          Explanation
        </button>
      </span>
    )}
    {result === 'correct' && <span className="text-ok-ink">Correct. </span>}
    {result === 'wrong' && <span className="text-warn-ink">Not quite. It will come up again. </span>}
    {result === 'shown' && <span className="text-warn-ink">It will come up again. </span>}
    {message && <span className="text-warn-ink">{message} </span>}
    {rule && (
      <span className="font-medium">
        <LookupWords text={rule} />
      </span>
    )}
  </div>
);

/** Answers, sounds and "Next", the same for every kind of task. */
const useTask = ({ onMiss, onNext }: Pick<TaskProps<unknown>, 'onMiss' | 'onNext'>) => {
  const [result, setResult] = useState<Result>(null);
  const [hint, setHint] = useState({ message: '', rule: '' });
  const play = useSound();
  const save = usePending(result === 'correct' ? () => onNext(false) : undefined);
  return {
    result,
    hint,
    clearHint: () => setHint({ message: '', rule: '' }),
    settle: (value: Exclude<Result, null>) => {
      play(value === 'correct' ? 'right' : value);
      if (value !== 'correct') onMiss();
      setHint({ message: '', rule: '' });
      setResult(value);
    },
    /** The learner tries again. */
    reject: (message: string, rule = '') => {
      play('wrong');
      onMiss();
      setHint({ message, rule });
    },
    /** Nothing was answered yet, so it is no mistake. */
    remind: (message: string) => setHint({ message, rule: '' }),
    next: () => {
      play('next');
      if (result === 'correct') save();
      else onNext(true);
    },
  };
};

const Actions: React.FC<{ isAnswered: boolean; onNext: () => void; onShow?: () => void; children?: React.ReactNode }> = ({ isAnswered, onNext, onShow, children }) => (
  <div className="flex min-h-12 flex-wrap items-center gap-2">
    {isAnswered ? (
      <Button autoFocus onClick={onNext}>
        Next
      </Button>
    ) : (
      <>
        {children}
        {onShow && (
          <button type="button" onMouseDown={e => e.preventDefault()} onClick={onShow} className={`text-button ${children ? '' : '-ml-3'}`}>
            Show answer
          </button>
        )}
      </>
    )}
  </div>
);

/** The sentence with the flags on the right. Their place is kept, so that the text does not move. */
const Spoken: React.FC<{ text: string; isShown: boolean; children: React.ReactNode }> = ({ text, isShown, children }) => (
  <div className="mb-4 flex min-h-[72px] items-start justify-between gap-2">
    {children}
    {isShown ? <SpeakButton text={text} label={`Listen: ${text}`} className="-mr-1.5" /> : <span className="-mr-1.5 h-11 w-[84px] flex-none" />}
  </div>
);

/** Articles always stand in this order, so that they are found quickly. */
const ARTICLES = ['a', 'an', 'the', NOTHING];
const arrange = (options: string[]): string[] => {
  const place = (option: string) => ARTICLES.indexOf(option.toLowerCase());
  return options.every(option => place(option) >= 0) ? options.sort((a, b) => place(a) - place(b)) : shuffle(options);
};

export const ChooseQuestion: React.FC<TaskProps<ChooseTask>> = ({ task, rules, source, ...props }) => {
  const { result, settle, next } = useTask(props);
  const [options] = useState(() => arrange([task.answer, ...task.wrong.map(({ text }) => text)]));
  const [picked, setPicked] = useState('');
  const isShort = options.every(option => option.split(' ').every(word => word.length <= 9) && option.length <= 16);
  const rule = task.wrong.find(({ text }) => text === picked)?.rule ?? task.rule;
  return (
    <>
      <h2 className={TITLE}>Which one fits?</h2>
      <Spoken text={fillGaps(task.text, [task.answer])} isShown={picked !== ''}>
        <p className={SENTENCE}>
          <SentenceText parts={toParts(task.text, picked ? task.answer : '…')} mode="gap" answer={!picked ? 'hidden' : result === 'correct' ? 'correct' : 'shown'} />
        </p>
      </Spoken>
      <AnswerOptions
        layout={isShort ? 'row' : 'column'}
        options={options}
        answer={task.answer}
        picked={picked}
        onPick={option => {
          setPicked(option);
          settle(option === task.answer ? 'correct' : 'wrong');
        }}
      />
      <Feedback result={result} rule={picked && rules[rule]} source={source} />
      <Actions isAnswered={picked !== ''} onNext={next} />
    </>
  );
};

const CHANGE_TITLES: Record<ChangeTask['task'], string> = {
  positive: 'Make it positive',
  negative: 'Make it negative',
  question: 'Make it a question',
  ask: 'Ask about the underlined words',
  start: 'Begin with the underlined words',
  imagine: 'Imagine it is different: begin with “If”',
  report: 'Tell a friend what was said',
  join: 'Make one sentence',
};

export const ChangeQuestion: React.FC<TaskProps<ChangeTask>> = ({ task, rules, ...props }) => {
  const { result, hint, clearHint, settle, reject, remind, next } = useTask(props);
  const [answer] = task.to;
  const [words] = useState(() => (task.extra ? shuffle([...answer.split(' '), ...task.extra]) : []));
  const [placed, setPlaced] = useState<number[]>([]);
  const [value, setValue] = useState('');
  const isAnswered = result !== null;
  const [before, after] = task.about ? task.from.split(task.about) : [task.from, ''];
  const check = () => {
    if (isAnswered) return next();
    if (value.trim() === '') return remind('Type the sentence first.');
    if (matchesSentence(value, task.to)) return settle('correct');
    reject(describeWrong(value, 'Not quite. Try again.'), rules[task.rule]);
  };
  return (
    <>
      <h2 className={TITLE}>{CHANGE_TITLES[task.task]}</h2>
      <Spoken text={answer} isShown={isAnswered}>
        <p className={SENTENCE}>
          <LookupWords text={before} sentence={task.from} />
          {task.about && (
            <span className="border-b-[3px] border-accent">
              <LookupWords text={task.about} sentence={task.from} offset={before.length} />
            </span>
          )}
          {after && <LookupWords text={after} sentence={task.from} offset={before.length + (task.about?.length ?? 0)} />}
        </p>
      </Spoken>
      {task.extra ? (
        <>
          <SentenceBuilder
            words={words}
            sentence={answer}
            placed={placed}
            isAnswered={isAnswered}
            onRight={() => settle('correct')}
            onWrong={rightWords => reject(describeWrongOrder(rightWords), rules[task.rule])}
            onChange={next => {
              setPlaced(next);
              clearHint();
            }}
          />
          {!isAnswered && <p className="mt-2 text-[15px] text-muted">Some words are not needed.</p>}
        </>
      ) : (
        <InputField
          value={isAnswered && result === 'shown' ? answer : value}
          onChange={typed => {
            if (isAnswered) return;
            setValue(typed);
            clearHint();
          }}
          onSubmit={check}
          state={result === 'correct' ? 'correct' : hint.message ? 'wrong' : 'neutral'}
          action={isAnswered ? 'Next' : 'Check'}
        />
      )}
      <Feedback result={result} message={hint.message} rule={isAnswered ? rules[task.rule] : hint.rule} />
      {(!isAnswered || task.extra) && <Actions isAnswered={isAnswered} onNext={next} onShow={() => settle('shown')} />}
    </>
  );
};

export const FixQuestion: React.FC<TaskProps<FixTask>> = ({ task, rules, source, ...props }) => {
  const { result, hint, clearHint, settle, reject, remind, next } = useTask(props);
  const [isFound, setIsFound] = useState(false);
  const [value, setValue] = useState('');
  const isAnswered = result !== null;
  const place = task.wrong ? findWords(task.text, task.wrong) : undefined;
  const corrected = getCorrected(task);
  const isWrongWord = (i: number) => place !== undefined && i >= place[0] && i <= place[1];
  const tap = (i: number) => {
    if (!isWrongWord(i)) return reject('Not this word.', 'Read the whole sentence again.');
    clearHint();
    setIsFound(true);
  };
  const check = () => {
    if (isAnswered) return next();
    if (value.trim() === '') return remind('Type the right form first.');
    // The whole sentence is right too
    if (matchesSentence(value, (task.right ?? []).flatMap(answer => [answer, getCorrected(task, answer)]))) return settle('correct');
    reject(describeWrong(value, 'Not quite. Try again.'), rules[task.rule]);
  };
  return (
    <>
      <h2 className={TITLE}>{isAnswered ? 'The right sentence' : isFound ? 'Correct the mistake' : 'Tap the mistake, if there is one'}</h2>
      <Spoken text={corrected} isShown={isAnswered}>
        <p className={SENTENCE}>
          {isAnswered ? (
            <LookupWords text={corrected} />
          ) : (
            task.text.split(' ').map((word, i) => (
              <React.Fragment key={i}>
                <button
                  type="button"
                  disabled={isFound}
                  onClick={() => tap(i)}
                  className={`min-h-11 rounded-lg px-1 enabled:hover:bg-accent/10 ${isFound && isWrongWord(i) ? 'bg-warn font-bold text-warn-ink' : ''}`}
                >
                  {word}
                </button>{' '}
              </React.Fragment>
            ))
          )}
        </p>
      </Spoken>
      {isFound && (
        <InputField
          value={result === 'shown' ? (task.right?.[0] ?? '') : value}
          onChange={typed => {
            if (isAnswered) return;
            setValue(typed);
            clearHint();
          }}
          onSubmit={check}
          state={result === 'correct' ? 'correct' : hint.message ? 'wrong' : 'neutral'}
          action={isAnswered ? 'Next' : 'Check'}
        />
      )}
      <Feedback result={result} message={hint.message} rule={isAnswered ? rules[task.rule] : hint.rule} source={source} />
      {(!isAnswered || !isFound) && (
        <Actions isAnswered={isAnswered} onNext={next} onShow={() => settle('shown')}>
          {!isFound && (
            <Button variant="outline" onClick={() => (task.wrong ? reject('There is one mistake.', rules[task.rule]) : settle('correct'))}>
              No mistake
            </Button>
          )}
        </Actions>
      )}
    </>
  );
};

/** A word is missing, so there is nothing to tap but the places between the words. */
export const FindQuestion: React.FC<TaskProps<FindTask>> = ({ task, rules, ...props }) => {
  const { result, hint, settle, reject, next } = useTask(props);
  const [wrong, setWrong] = useState(-1);
  const isAnswered = result !== null;
  const completed = getCompleted(task);
  const place = task.before ? findWords(task.text, task.before)?.[0] : undefined;
  const tap = (i: number) => {
    if (i === place) return settle('correct');
    setWrong(i);
    reject('Nothing is missing here.', 'Look for a thing that has no a, an or the, and needs one.');
  };
  const words = (isAnswered ? completed : task.text).split(' ');
  return (
    <>
      <h2 className={TITLE}>{isAnswered ? 'The right sentence' : 'Is a word missing? Tap its place'}</h2>
      <Spoken text={completed} isShown={isAnswered}>
        {isAnswered ? (
          <p className={SENTENCE}>
            {task.word && place !== undefined ? (
              <>
                <LookupWords text={words.slice(0, place).map(word => `${word} `).join('')} />
                <span className="rounded-md bg-ok px-1.5 font-bold text-ok-ink">{task.word}</span> <LookupWords text={words.slice(place + 1).join(' ')} />
              </>
            ) : (
              <LookupWords text={completed} />
            )}
          </p>
        ) : (
          <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-2 text-[22px] md:text-[25px]">
            {words.map((word, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Before “${word}”`}
                  onClick={() => tap(i)}
                  className={`h-11 w-8 rounded-lg border-2 border-dashed hover:border-accent ${wrong === i ? 'border-warn-ink bg-warn' : 'border-edge'}`}
                />
                {word}
              </span>
            ))}
          </p>
        )}
      </Spoken>
      <Feedback result={result} message={hint.message} rule={isAnswered ? rules[task.rule] : hint.rule} />
      <Actions isAnswered={isAnswered} onNext={next} onShow={() => settle('shown')}>
        <Button variant="outline" onClick={() => (task.word ? reject('A word is missing.', rules[task.rule]) : settle('correct'))}>
          Nothing is missing
        </Button>
      </Actions>
    </>
  );
};

/** At the beginning of a sentence the menu has capital letters too. */
const toMenu = (options: string[], [answer]: string[]): string[] =>
  /^[A-Z]/.test(answer) ? options.map(option => (option === NOTHING ? option : option[0].toUpperCase() + option.slice(1))) : options;

export const StoryQuestion: React.FC<TaskProps<Story>> = ({ task, rules, ...props }) => {
  const { result, hint, clearHint, settle, next } = useTask(props);
  const play = useSound();
  const gaps = task.lines.flatMap(line => line.gaps);
  const [values, setValues] = useState<string[]>(() => gaps.map(() => ''));
  /** Which gaps are right, since the last check. */
  const [checked, setChecked] = useState<(boolean | undefined)[]>(() => gaps.map(() => undefined));
  const [message, setMessage] = useState({ text: '', rule: '' });
  const isAnswered = result !== null;
  const check = () => {
    if (values.some(value => value.trim() === '')) return setMessage({ text: 'Fill in every gap first.', rule: '' });
    const right = gaps.map(({ answers }, i) => matchesSentence(values[i], answers));
    setChecked(right);
    if (right.every(Boolean)) {
      setMessage({ text: '', rule: '' });
      return settle('correct');
    }
    play('wrong');
    right.forEach((isRight, i) => !isRight && props.onMiss(i));
    const first = right.indexOf(false);
    setMessage({ text: describeWrong(values[first], `Gap ${first + 1} is not right yet.`), rule: rules[gaps[first].rule] });
  };
  const show = () => {
    checked.forEach((isRight, i) => !isRight && props.onMiss(i));
    setMessage({ text: '', rule: '' });
    settle('shown');
  };
  const change = (index: number, value: string) => {
    setValues(all => all.map((own, other) => (other === index ? value : own)));
    setChecked(all => all.map((own, other) => (other === index ? undefined : own)));
    setMessage({ text: '', rule: '' });
    clearHint();
  };
  const getGapColors = (index: number) =>
    checked[index] === true ? 'border-ok-ink bg-ok text-ok-ink' : checked[index] === false ? 'border-warn-ink bg-warn' : 'border-edge bg-field';
  let number = 0;
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        if (!isAnswered) check();
      }}
    >
      <h2 className={TITLE}>{task.title}</h2>
      {isAnswered ? (
        <div className="flex flex-col gap-1">
          {getStoryLines(task).map(line => (
            <div key={line} className="flex items-center justify-between gap-2 text-[19px] leading-snug md:text-[21px]">
              <p className="min-w-0">
                <LookupWords text={line} />
              </p>
              <SpeakButton text={toSpeech(line)} label={`Listen: ${toSpeech(line)}`} className="-mr-1.5" />
            </div>
          ))}
        </div>
      ) : (
        <div className="text-[19px] leading-[2.7] md:text-[21px]">
          {task.lines.map(({ text }) => (
            <p key={text}>
              {text.split('_').map((part, i, { length }) => {
                const index = i < length - 1 ? number++ : -1;
                return (
                  <React.Fragment key={i}>
                    <LookupWords text={part} sentence={text} offset={text.split('_').slice(0, i).join('_').length + (i > 0 ? 1 : 0)} />
                    {index >= 0 && (
                      <span className="whitespace-nowrap">
                        {task.options ? (
                          <select
                            value={values[index]}
                            disabled={checked[index] === true}
                            onChange={e => change(index, e.target.value)}
                            aria-label={`Gap ${index + 1}`}
                            aria-invalid={checked[index] === false}
                            className={`h-11 rounded-xl border-2 px-2 text-[18px] font-semibold leading-none outline-none focus:border-accent disabled:opacity-100 ${getGapColors(index)}`}
                          >
                            <option value="">…</option>
                            {toMenu(task.options, gaps[index].answers).map(option => (
                              <option key={option}>{option}</option>
                            ))}
                          </select>
                        ) : (
                          <>
                            <input
                              type="text"
                              value={values[index]}
                              readOnly={checked[index] === true}
                              onChange={e => change(index, e.target.value)}
                              aria-label={`Gap ${index + 1}: ${gaps[index].verb}`}
                              aria-invalid={checked[index] === false}
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              className={`h-11 w-[136px] md:w-[168px] rounded-xl border-2 px-3 text-[18px] font-semibold leading-none outline-none focus:border-accent ${getGapColors(index)}`}
                            />{' '}
                            <span className="text-[16px] text-muted">({gaps[index].verb})</span>
                          </>
                        )}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </p>
          ))}
        </div>
      )}
      <Feedback result={result} message={message.text || hint.message} rule={message.rule} />
      <Actions isAnswered={isAnswered} onNext={next} onShow={show}>
        <Button type="submit">Check</Button>
      </Actions>
    </form>
  );
};

/** Two baskets. A wrong one explains why, and the item stays until it is in the right one. */
export const SortGame: React.FC<{ level: SortLevel; queue: number[]; done: number[]; onMiss: () => void; onRight: () => void; onFinish: () => void }> = ({
  level: { title, baskets, hints, items },
  queue,
  done,
  onMiss,
  onRight,
  onFinish,
}) => {
  const [wrong, setWrong] = useState(-1);
  const play = useSound();
  const item = queue.length > 0 ? items[queue[0]] : undefined;
  const drop = (basket: number) => {
    if (!item) return;
    const isRight = item.basket === basket;
    play(isRight ? 'right' : 'wrong');
    setWrong(isRight ? -1 : basket);
    if (isRight) onRight();
    else onMiss();
  };
  return (
    <>
      <h2 className={TITLE}>{title}</h2>
      <p aria-live="polite" className="flex min-h-[80px] items-center text-[24px] font-bold leading-tight md:text-[28px]">
        {item ? item.text.replace('_', '…') : <span className="text-ok-ink">All sorted.</span>}
      </p>
      <div className="grid grid-cols-2 grid-rows-[auto_1fr] gap-2.5">
        {baskets.map((name, basket) => (
          <button
            key={name}
            type="button"
            disabled={!item}
            aria-label={name}
            onClick={() => drop(basket)}
            className={`row-span-2 grid min-w-0 gap-y-0 rounded-2xl border-2 p-1.5 [grid-template-rows:subgrid] ${
              wrong === basket ? 'border-warn-ink bg-warn text-warn-ink' : 'border-edge bg-field text-ink enabled:hover:border-accent'
            }`}
          >
            <span className="grid min-h-12 w-full place-items-center px-1 text-[17px] font-bold leading-tight md:text-[19px]">{name}</span>
            <span className="flex min-h-[132px] w-full flex-col gap-1.5 rounded-xl bg-accent/10 px-2 py-2 text-left text-[16px] leading-snug text-ink">
              {done.map(i => items[i].basket === basket && <span key={i}>{fillGaps(items[i].text, [name])}</span>)}
            </span>
          </button>
        ))}
      </div>
      <Feedback message={wrong >= 0 ? 'Not this one.' : ''} rule={wrong >= 0 ? hints[1 - wrong] : ''} />
      <div className="h-12">
        {!item && (
          <Button autoFocus onClick={onFinish}>
            Next
          </Button>
        )}
      </div>
    </>
  );
};
