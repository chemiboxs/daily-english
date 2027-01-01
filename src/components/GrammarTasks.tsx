import React, { useState } from 'react';
import { NOTHING, fillGaps, getCompleted, getCorrected, matchesSentence, toParts } from '../grammar';
import { ChangeTask, ChooseTask, FindTask, FixTask } from '../types/grammar';
import { describeWrong } from '../utils/answer';
import { findWords } from '../utils/grammarSchema';
import { shuffle } from '../utils/shuffle';
import { AnswerOptions } from './AnswerOptions';
import { Button } from './Button';
import { Actions, Feedback, SENTENCE, Spoken, TITLE, TaskProps, TypedAnswer, useTask } from './GrammarTaskParts';
import { LookupWords } from './LookupWords';
import { SentenceBuilder, describeWrongOrder } from './SentenceBuilder';
import { SentenceText } from './SentenceText';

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
        <TypedAnswer
          value={result === 'shown' ? answer : value}
          onType={typed => {
            setValue(typed);
            clearHint();
          }}
          onSubmit={check}
          result={result}
          isWrong={hint.message !== ''}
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
        <TypedAnswer
          value={result === 'shown' ? (task.right?.[0] ?? '') : value}
          onType={typed => {
            setValue(typed);
            clearHint();
          }}
          onSubmit={check}
          result={result}
          isWrong={hint.message !== ''}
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
