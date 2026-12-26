import type { Topic } from '../types/grammar';

const count = (text: string, part: string): number => text.split(part).length - 1;
const LEVELS = ['easy', 'medium', 'hard'];

/** Everything that is wrong in the file of a topic. The build stops if there is anything. */
export const findTopicProblems = (data: unknown): string[] => {
  const topic = data as Topic;
  const problems: string[] = [];
  const check = (isRight: boolean, place: string, problem: string) => {
    if (!isRight) problems.push(`${place}: ${problem}`);
  };
  try {
    const used = new Set<string>();
    const checkRule = (rule: string, place: string) => {
      used.add(rule);
      check(rule in topic.rules, place, `there is no rule "${rule}"`);
    };
    for (const field of ['id', 'title', 'group', 'example', 'keywords'] as const) check(!!topic[field], field, 'is missing');
    check(!!topic.explanation.line !== !!topic.badge, 'badge', 'the list needs a line or a badge');
    for (const { subjects, positive, negative, question, answer } of topic.explanation.forms ?? []) {
      check(subjects.length > 0, 'forms', 'there are no subjects');
      for (const line of [positive, negative, question]) check(count(line, '_') === 1, line, 'needs one "_"');
      check(count(answer, '_') === 2, answer, 'needs two "_"');
    }
    for (const exercise of ['sort', 'choose', 'change', 'find', 'fix', 'story'] as const) check((topic[exercise] ?? LEVELS).length === 3, exercise, 'needs three levels');
    topic.sort.forEach(({ baskets, hints, items }, i) => {
      check(baskets.length === 2 && hints.length === 2, `sort, ${LEVELS[i]}`, 'needs two baskets and two hints');
      check([0, 1].every(basket => items.some(item => item.basket === basket)), `sort, ${LEVELS[i]}`, 'a basket stays empty');
      check(new Set(items.map(({ text }) => text)).size === items.length, `sort, ${LEVELS[i]}`, 'an item stands there twice');
    });
    for (const { text, answer, rule, wrong } of topic.choose.flat()) {
      check(count(text, '_') === 1, text, 'needs one "_"');
      const answers = [answer, ...wrong.map(option => option.text)];
      check(new Set(answers).size === answers.length && [3, 4].includes(answers.length), text, 'needs three or four different answers');
      [rule, ...wrong.map(option => option.rule)].forEach(key => checkRule(key, text));
    }
    for (const { task, from, about, to, extra, rule } of topic.change?.flat() ?? []) {
      check(['positive', 'negative', 'question', 'ask', 'start', 'imagine', 'report', 'join'].includes(task), from, `there is no task "${task}"`);
      check(to.length > 0, from, 'has no answer');
      check(!['ask', 'start'].includes(task) || (!!about && count(from, about) === 1), from, 'needs the part to ask about or to begin with');
      check(!extra || extra.every(word => !to[0].split(' ').includes(word)), from, 'an extra word belongs to the answer');
      checkRule(rule, from);
    }
    for (const { text, word, before, rule } of topic.find?.flat() ?? []) {
      check(!word === !before, text, 'needs both "word" and "before", or none');
      check(!before || findWords(text, before) !== undefined, text, `"${before}" does not stand there once`);
      checkRule(rule, text);
    }
    for (const { text, wrong, right, rule } of topic.fix?.flat() ?? []) {
      check(!wrong || findWords(text, wrong) !== undefined, text, `"${wrong}" does not stand there once`);
      check(!wrong === !right?.length, text, 'needs both "wrong" and "right", or none');
      checkRule(rule, text);
    }
    for (const { lines, options } of topic.story.flat()) {
      for (const { text, gaps } of lines) {
        check(count(text, '_') === gaps.length, text, 'needs one "_" for each gap');
        for (const { answers, rule, verb } of gaps) {
          check(!options === !!verb, text, 'needs "options" for the story or a "verb" for each gap');
          check(!options || answers.every(answer => options.includes(answer.toLowerCase())), text, 'an answer is not in the menu');
          check(answers.length > 0, text, 'a gap has no answer');
          checkRule(rule, text);
        }
      }
    }
    // Rules of exercises only: one that is never shown is a mistake too
    for (const rule of Object.keys(topic.rules)) check(used.has(rule), 'rules', `"${rule}" is not used`);
  } catch (error) {
    problems.push(String(error));
  }
  return problems;
};

const strip = (word: string): string => word.replace(/[.,!?]+$/, '');

/** The numbers of the first and the last word of a part of the sentence. Undefined if it does not stand there exactly once. */
export const findWords = (sentence: string, part: string): [first: number, last: number] | undefined => {
  const words = sentence.split(' ').map(strip);
  const size = part.split(' ').length;
  const found = words.flatMap((_, i) => (words.slice(i, i + size).join(' ') === part ? [i] : []));
  return found.length === 1 ? [found[0], found[0] + size - 1] : undefined;
};
