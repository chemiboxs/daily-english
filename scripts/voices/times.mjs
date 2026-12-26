import fs from 'node:fs';
import path from 'node:path';

// When each word of a text begins. The app highlights the words of "Shadowing" with it.
const FILE = path.resolve(import.meta.dirname, '../../src/wordTimes.json');
/** For texts that are not published yet, see scripts/withheld.mjs. */
const WITHHELD = path.resolve(import.meta.dirname, '../../src/withheld/wordTimes.json');

const SOUND = /[\p{L}ˈˌ]/u;

/** Groups of sounds between spaces and punctuation: { size, at }, where `at` is the index of the first sign. */
const getGroups = signs => {
  const groups = [];
  signs.forEach((sign, i) => {
    if (!SOUND.test(sign)) return;
    if (i > 0 && SOUND.test(signs[i - 1])) groups.at(-1).size++;
    else groups.push({ at: i, size: 1 });
  });
  return groups;
};

/**
 * Finds the place of each word in the sounds. Usually one group is one word, but "of the" is spoken as one group, and a word
 * with a hyphen as two. `sizes` says how many signs each word has when it is said alone. Returns indexes of `signs`.
 */
export const findWords = (signs, sizes) => {
  const groups = getGroups(signs);
  /** best[w][g]: the first w words are the first g groups. */
  const best = Array.from({ length: sizes.length + 1 }, () => Array(groups.length + 1).fill(undefined));
  best[0][0] = { cost: 0 };
  const sum = numbers => numbers.reduce((total, number) => total + number, 0);
  for (let w = 0; w <= sizes.length; w++) {
    for (let g = 0; g <= groups.length; g++) {
      if (!best[w][g]) continue;
      for (const [words, count] of [[1, 1], [2, 1], [3, 1], [1, 2], [1, 3]]) {
        if (w + words > sizes.length || g + count > groups.length) continue;
        const difference = sum(sizes.slice(w, w + words)) - sum(groups.slice(g, g + count).map(({ size }) => size));
        const cost = best[w][g].cost + Math.abs(difference) + (words + count - 2) * 1.5;
        const old = best[w + words][g + count];
        if (!old || cost < old.cost) best[w + words][g + count] = { cost, words, count };
      }
    }
  }
  if (!best[sizes.length][groups.length]) return undefined;
  const places = [];
  for (let w = sizes.length, g = groups.length; w > 0; ) {
    const { words, count } = best[w][g];
    [w, g] = [w - words, g - count];
    // Two words in one group share it by their size
    const all = sum(sizes.slice(w, w + words));
    places.unshift(...Array.from({ length: words }, (_, i) => groups[g].at + Math.round((groups[g].size * sum(sizes.slice(w, w + i))) / all)));
  }
  return places;
};

const load = target => JSON.parse(fs.readFileSync(target, 'utf8'));

/** One text in one line, so that a change is easy to see in Git. */
const save = (target, times) => {
  const voices = Object.entries(times).map(([voice, texts]) => {
    const lines = Object.entries(texts).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, numbers]) => `${JSON.stringify(name)}: ${JSON.stringify(numbers)}`);
    return `${JSON.stringify(voice)}: {\n${lines.join(',\n')}${lines.length > 0 ? '\n' : ''}}`;
  });
  fs.writeFileSync(`${target}.tmp`, `{\n${voices.join(',\n')}\n}\n`);
  fs.renameSync(`${target}.tmp`, target);
};

/** Two terminals can record at once, so one waits while the other changes the file. */
const change = (target, apply) => {
  const lock = `${target}.lock`;
  for (let tries = 0; ; tries++) {
    try {
      fs.mkdirSync(lock);
      break;
    } catch {
      // Left behind by a run that was stopped
      if (tries > 100) fs.rmSync(lock, { recursive: true, force: true });
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
  try {
    const times = load(target);
    apply(times);
    save(target, times);
  } finally {
    fs.rmSync(lock, { recursive: true, force: true });
  }
};

export const saveTimes = (voice, name, numbers, isWithheld = fs.existsSync(WITHHELD) && Boolean(load(WITHHELD)[voice]?.[name])) =>
  change(isWithheld ? WITHHELD : FILE, times => {
    times[voice] = { ...times[voice], [name]: numbers };
  });

/** `names` are the names of all texts that still have times. */
export const removeOldTimes = (voice, names) =>
  [FILE, WITHHELD].filter(target => fs.existsSync(target)).forEach(target =>
    change(target, times => {
      times[voice] = Object.fromEntries(Object.entries(times[voice] ?? {}).filter(([name]) => names.has(name)));
    }),
  );
