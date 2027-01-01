import React, { useState } from 'react';
import { NOTHING, getStoryLines, matchesSentence, toSpeech } from '../grammar';
import { Story } from '../types/grammar';
import { describeWrong } from '../utils/answer';
import { Button } from './Button';
import { Actions, Feedback, TITLE, TaskProps, useTask } from './GrammarTaskParts';
import { LookupWords } from './LookupWords';
import { SpeakButton } from './SpeakButton';

/** At the beginning of a sentence the menu has capital letters too. */
const toMenu = (options: string[], [answer]: string[]): string[] =>
  /^[A-Z]/.test(answer) ? options.map(option => (option === NOTHING ? option : option[0].toUpperCase() + option.slice(1))) : options;

export const StoryQuestion: React.FC<TaskProps<Story>> = ({ task, rules, ...props }) => {
  const { result, hint, clearHint, settle, reject, remind, next } = useTask(props);
  const gaps = task.lines.flatMap(line => line.gaps);
  const [values, setValues] = useState<string[]>(() => gaps.map(() => ''));
  /** Which gaps are right, since the last check. */
  const [checked, setChecked] = useState<(boolean | undefined)[]>(() => gaps.map(() => undefined));
  const isAnswered = result !== null;
  const check = () => {
    if (values.some(value => value.trim() === '')) return remind('Fill in every gap first.');
    const right = gaps.map(({ answers }, i) => matchesSentence(values[i], answers));
    setChecked(right);
    if (right.every(Boolean)) return settle('correct');
    right.forEach((isRight, i) => !isRight && props.onMiss(i));
    const first = right.indexOf(false);
    reject(describeWrong(values[first], `Gap ${first + 1} is not right yet.`), rules[gaps[first].rule]);
  };
  const show = () => {
    checked.forEach((isRight, i) => !isRight && props.onMiss(i));
    settle('shown');
  };
  const change = (index: number, value: string) => {
    setValues(all => all.map((own, other) => (other === index ? value : own)));
    setChecked(all => all.map((own, other) => (other === index ? undefined : own)));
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
      <Feedback result={result} message={hint.message} rule={hint.rule} />
      <Actions isAnswered={isAnswered} onNext={next} onShow={show}>
        <Button type="submit">Check</Button>
      </Actions>
    </form>
  );
};
