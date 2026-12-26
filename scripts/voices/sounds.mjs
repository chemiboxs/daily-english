// Checks a recording sound by sound. A recogniser guesses a missing sound from the sentence ("I like music" without the "I"), so
// this asks another question: how much worse does the recording fit if this sound is left out? Below 0 the sound is not there.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const { InferenceSession, Tensor } = createRequire(import.meta.url)('onnxruntime-node');

/** Free (Apache 2.0). It knows the same signs for sounds as the voices, and no words: so it cannot guess. */
const MODEL = 'onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX';
const FILES = ['vocab.json', 'onnx/model_quantized.onnx'];
const folder = path.join(import.meta.dirname, 'model', MODEL);

const RATE = 16000;
/** The model listens in steps of 20 ms, the measurements in steps of 5 ms. */
const FRAME = RATE * 0.02;
const STEP = RATE * 0.005;
const MS = 5;
/** Silence around the recording: without it the first sound is not heard well. */
const PAD = RATE * 0.4;

/** What a listener accepts for each sound: accents and fast speech change them. */
const SIMILAR = `t ɾ d tʃ ʔ|d ɾ t dʒ ð|ɾ t d|ə ɐ ʌ ᵻ ɪ ɚ ɛ ʊ æ a|ɐ ə ʌ ᵻ ɪ a æ eɪ|ᵻ ɪ ə i ɛ|ʌ ə ɐ ɑ ɑː ɒ a|ɪ ᵻ i ə ɛ iː|iː i ɪ|i iː ɪ ᵻ
ɑː ɑ ɔ ɔː ɒ ʌ a aː|ɔː ɔ ɑː ɒ oː oʊ ɔːɹ oːɹ|ɔ ɔː ɑː ɒ oː|ɒ ɔ ɔː ɑː ʌ ɑ|uː u ʊ ʉ|u uː ʊ|ʊ uː u ə ʌ|æ a ɛ ɐ ʌ|a æ ɐ ʌ ɑː|ɛ e æ ɪ ɛː eɪ|e ɛ eɪ
ɚ ə ɜː ɹ əɹ ɐ|ɜː ɚ ɜ ə ɔː|eɪ ɛ e eː æi|oʊ əʊ o oː ɔ ɔː|əʊ oʊ o ə ɔ oː|aɪ ai a ɑː æ ʌ aɪə aɪɚ|aʊ a æ ɑː aʊə|ɔɪ oɪ ɔ ɔː øi
z s ʒ|s z ts ʃ|ʃ s tʃ ʒ|ʒ ʃ dʒ z|tʃ ʃ t dʒ ts|dʒ tʃ d ʒ|θ f ð t s|ð d θ v l n|v f b ð|f v θ|ŋ n ɡ|n ŋ m n̩|m n|n̩ n ən ə|əl l ə ʊ oː|l əl ɫ w|ɹ ɚ w r ɻ|w ʊ uː v ɹ|j i iː ʒ|h x ɦ|b p v|p b|k ɡ|ɡ k
iə ɪɹ ɪ iː i ɪə|ɪɹ iə ɪ iː i|eə ɛɹ ɛ ɛː e|ɛɹ eə ɛ ɛː e|ʊɹ ʊə ʊ ɔː ɔːɹ uː|ʊə ʊɹ ʊ ɔː uː|ɑːɹ ɑː ɑ a aː|ɔːɹ oːɹ ɔː ɔ oː|oːɹ ɔːɹ ɔː ɔ oː|aɪɚ aɪə aɪ|aɪə aɪɚ aɪ`
  .split(/[|\n]/)
  .map(line => line.split(' '));
const SOUNDS = SIMILAR.map(([sound]) => sound).sort((a, b) => b.length - a.length);
/** Kokoro's signs that the model does not know. A missing one makes good recordings look bad. */
const OTHER_SIGNS = { Y: 'ɔɪ', ᵊ: 'ə', o: 'ɔː', ɜ: 'ɜː', ɑ: 'ɑː', r: 'ɹ', g: 'ɡ', ʔ: 't' };
/** What may be heard before or after the text: "part", "uh". */
const EXTRA = 's z ʃ f v θ ð t d k ɡ p b tʃ dʒ m n ŋ l ɹ w j h ə ɪ iː ɛ æ ɑː ʌ uː eɪ aɪ oʊ ɚ'.split(' ');

/** "ˈaɪ lˈaɪk" -> its sounds, the word each one belongs to, and its place in the text. */
export const splitSounds = text => {
  const found = [];
  let word = 0;
  for (let at = 0; at < text.length; ) {
    if (/\s/.test(text[at])) word++;
    const sound = SOUNDS.find(sign => text.startsWith(sign, at));
    const other = OTHER_SIGNS[text[at]];
    if (sound || other) found.push({ sound: sound ?? other, word, at });
    at += sound?.length ?? 1;
  }
  return found;
};

const add = (a, b) => (a > b ? a + Math.log1p(Math.exp(b - a)) : b === -Infinity ? a : b + Math.log1p(Math.exp(a - b)));

/** How well the sounds fit the recording (CTC). `rows` has for each sound how probable it is in every step. */
const getFit = (silence, rows, names) => {
  const states = rows.length * 2 + 1;
  let now = new Float64Array(states).fill(-Infinity);
  let next = new Float64Array(states);
  now[0] = silence[0];
  if (rows.length) now[1] = rows[0][0];
  for (let t = 1; t < silence.length; t++) {
    for (let s = 0; s < states; s++) {
      const sound = (s - 1) / 2;
      let value = s > 0 ? add(now[s], now[s - 1]) : now[s];
      if (s % 2 && sound > 0 && names[sound] !== names[sound - 1]) value = add(value, now[s - 2]);
      next[s] = value + (s % 2 ? rows[sound][t] : silence[t]);
    }
    [now, next] = [next, now];
  }
  return states > 1 ? add(now[states - 1], now[states - 2]) : now[0];
};

/** The steps of the first, the second and the last sound on the best path. */
const findEdges = (silence, rows, names) => {
  const states = rows.length * 2 + 1;
  let now = new Float64Array(states).fill(-Infinity);
  now[0] = silence[0];
  now[1] = rows[0][0];
  const from = [];
  for (let t = 1; t < silence.length; t++) {
    const next = new Float64Array(states);
    const steps = new Int8Array(states);
    for (let s = 0; s < states; s++) {
      const sound = (s - 1) / 2;
      let value = now[s];
      if (s > 0 && now[s - 1] > value) [value, steps[s]] = [now[s - 1], 1];
      if (s % 2 && sound > 0 && names[sound] !== names[sound - 1] && now[s - 2] > value) [value, steps[s]] = [now[s - 2], 2];
      next[s] = value + (s % 2 ? rows[sound][t] : silence[t]);
    }
    from.push(steps);
    now = next;
  }
  let state = now[states - 1] > now[states - 2] ? states - 1 : states - 2;
  let [first, second, last] = [0, 0, 0];
  for (let t = silence.length - 1; t >= 0; t--) {
    if (state === states - 2) last = Math.max(last, t);
    if (state === 1) first = t;
    if (state === 3) second = t;
    if (t) state -= from[t - 1][state];
  }
  return { first, second, last };
};

const readSound = file => {
  const { stdout, status } = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], {
    maxBuffer: 1e9,
  });
  if (status !== 0) throw new Error(`${file} cannot be played`);
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
};

/** Loudness of every 5 ms, compared with the loud parts of the recording. */
const measure = audio => {
  const steps = Array.from({ length: Math.floor(audio.length / STEP) }, (_, i) => {
    const part = audio.subarray(i * STEP, (i + 1) * STEP);
    return 10 * Math.log10(part.reduce((sum, value) => sum + value ** 2, 0) / STEP + 1e-10);
  });
  const loud = steps.toSorted((a, b) => a - b)[Math.floor(steps.length * 0.95)];
  return steps.map(value => value - loud);
};

const download = async () => {
  for (const name of FILES) {
    const file = path.join(folder, name);
    if (fs.existsSync(file)) continue;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const response = await fetch(`https://huggingface.co/${MODEL}/resolve/main/${name}`);
    if (!response.ok) throw new Error(`${name} cannot be downloaded (${response.status})`);
    fs.writeFileSync(`${file}.tmp`, Buffer.from(await response.arrayBuffer()));
    fs.renameSync(`${file}.tmp`, file);
  }
};

/** Loads the model. The first time it downloads 320 MB into scripts/voices/model. */
export const loadSoundCheck = async () => {
  await download();
  const numbers = JSON.parse(fs.readFileSync(path.join(folder, 'vocab.json'), 'utf8'));
  const session = await InferenceSession.create(path.join(folder, 'onnx/model_quantized.onnx'), {});
  const similar = new Map(SIMILAR.map(signs => [signs[0], signs.map(sign => numbers[sign]).filter(number => number !== undefined)]));

  /** The probability of each sound in every step of 20 ms. */
  const hear = async audio => {
    const padded = new Float32Array(audio.length + 2 * PAD);
    padded.set(audio, PAD);
    const mean = padded.reduce((sum, value) => sum + value, 0) / padded.length;
    const spread = Math.sqrt(padded.reduce((sum, value) => sum + (value - mean) ** 2, 0) / padded.length + 1e-7);
    const input_values = new Tensor('float32', padded.map(value => (value - mean) / spread), [1, padded.length]);
    const { logits } = await session.run({ input_values });
    const [, steps, size] = logits.dims;
    const chances = Float32Array.from(logits.data);
    for (let t = 0; t < steps; t++) {
      const row = chances.subarray(t * size, (t + 1) * size);
      const highest = row.reduce((most, value) => Math.max(most, value), -Infinity);
      const total = row.reduce((sum, value) => sum + Math.exp(value - highest), 0);
      row.forEach((value, i) => (row[i] = Math.exp(value - highest) / total));
    }
    const getRow = signs =>
      Float32Array.from({ length: steps }, (_, t) => Math.log(signs.reduce((sum, sign) => sum + chances[t * size + sign], 0) + 1e-30));
    return { getRow, silence: getRow([0]) };
  };

  /**
   * `scores`: for every sound of `sounds` how sure it is that it was said, and the same for whole `words`. `after` and `before`:
   * above 0 there is one more sound than expected. The rest is measured in ms.
   */
  return async (file, sounds) => {
    const audio = readSound(file);
    const parts = splitSounds(sounds);
    const names = parts.map(({ sound }) => sound);
    const { getRow, silence } = await hear(audio);
    const rows = names.map(name => getRow(similar.get(name)));
    const fit = getFit(silence, rows, names);
    const without = isLeft => fit - getFit(silence, rows.filter((_, i) => isLeft(i)), names.filter((_, i) => isLeft(i)));
    const extra = EXTRA.map(name => ({ name: `+${name}`, row: getRow([numbers[name]]) }));
    const findExtra = place => {
      const all = extra.map(({ name, row }) => {
        const [more, theirs] = place === 'before' ? [[row, ...rows], [name, ...names]] : [[...rows, row], [...names, name]];
        return { name: name.slice(1), value: getFit(silence, more, theirs) - fit };
      });
      return all.reduce((best, one) => (one.value > best.value ? one : best));
    };
    const words = [...new Set(parts.map(({ word }) => word))];

    const steps = measure(audio);
    const { first, second, last } = findEdges(silence, rows, names);
    const toStep = frame => Math.round((frame * FRAME - PAD) / STEP);
    const lastValue = audio.findLastIndex(value => Math.abs(value) > 10 ** (-75 / 20));
    let [pause, quiet] = [0, 0];
    for (let i = Math.max(0, toStep(first)); i < Math.min(steps.length, toStep(last)); i++) {
      quiet = steps[i] < -32 ? quiet + 1 : 0;
      pause = Math.max(pause, quiet);
    }
    const heard = value => value > -40;
    return {
      parts,
      scores: parts.map((_, i) => without(other => other !== i)),
      words: words.map(word => ({ word, score: without(other => parts[other].word !== word) })),
      before: findExtra('before'),
      after: findExtra('after'),
      deadEnd: ((audio.length - 1 - lastValue) / RATE) * 1000,
      startLoudness: 10 * Math.log10(audio.subarray(0, RATE * 0.01).reduce((sum, value) => sum + value ** 2, 0) / (RATE * 0.01) + 1e-10),
      pause: pause * MS,
      length: (steps.findLastIndex(heard) - steps.findIndex(heard)) * MS,
      // From the first moment that is heard until the second sound
      firstLength: second ? (toStep(second) - steps.findIndex(value => value > -30)) * MS : undefined,
      airAfter: steps.slice(Math.max(0, toStep(last + 1) + 12)).filter(value => value > -30).length * MS,
    };
  };
};

const VOWEL = /^[aeiouɪʊəɚɜɔɑɐʌɛæɒᵻ]/;
/** Next to another of these a sound is hardly heard, in good speech too: "went to", "does she", "did you", "in the". */
const NEIGHBOURS = new Set('t d s z ʃ ʒ θ ð tʃ dʒ ɾ n l'.split(' '));
const WEAK_VOWELS = new Set(['ə', 'ɐ', 'ᵻ', 'ɪ', 'ɚ', 'ʊ']);
/** A long "l", "er" or "aw" can look like one more sound of this kind. */
const FADING_SOUNDS = new Set(['ə', 'ʌ', 'h', 'ɹ', 'ɚ', 'ɪ']);
const FADES = new Set('ə ɚ ɹ ɑː ɔː ɑːɹ ɔːɹ oːɹ ɪɹ ɛɹ ʊɹ aɪɚ aɪə iə eə aʊ oʊ əʊ'.split(' '));

/**
 * The faults in what the check returned, as { kind, size, at }; `at` is the place in `sounds` that needs a stress. The limits come
 * from about 1,400 recordings that a person has judged and a sample of the others, see VOICE-RECORDINGS.md.
 */
export const findSoundFaults = ({ parts, scores, words, before, after, deadEnd, startLoudness, airAfter, firstLength }, text) => {
  const faults = [];
  const add = (kind, size, at) => faults.push({ kind, size, at });
  const names = parts.map(({ sound }) => sound);
  const last = names.length - 1;
  const isSingle = words.length === 1;

  /** "I", also in "I am". It is lost so often that it looks normal, but the learner needs it. */
  const isI = i =>
    names[i] === 'aɪ' &&
    parts[i - 1]?.word !== parts[i].word &&
    (parts[i + 1]?.word !== parts[i].word || (/^[ɐaæ]$/.test(names[i + 1]) && names[i + 2] === 'm')) &&
    /\bI\b/.test(text);
  /**
   * A swallowed "I" scores 3, a full one 7 to 10 (the user rejected 3.3 and 3.5, and kept everything from 5). Inside a sentence it is
   * weaker in good speech too.
   */
  const written = [...text.matchAll(/\bI\b(?!['’])/g)].map(({ index }) => /(^|[.!?,:;—–…])[\s"'“”‘’]*$/.test(text.slice(0, index)));
  const spoken = names.flatMap((_, i) => (isI(i) ? [i] : []));
  const getLimit = i => (written.length !== spoken.length ? 0.5 : written[spoken.indexOf(i)] ? 4 : 2);
  const isWeak = i => {
    const [previous, next] = [names[i - 1], names[i + 1]];
    if (NEIGHBOURS.has(names[i]) && (NEIGHBOURS.has(previous) || NEIGHBOURS.has(next))) return true;
    if (names[i] === 'j' && (NEIGHBOURS.has(previous) || /^[kiɪ]/.test(previous ?? ''))) return true;
    // "View", "menu"
    if (names[i] === 'uː' && previous === 'j') return true;
    // "Our" sounds like "are"
    if (previous === 'aʊ' || (names[i] === 'aʊ' && /^[əɚ]$/.test(next))) return true;
    if (/^(l|əl|ɹ)$/.test(names[i]) && VOWEL.test(previous ?? '')) return true;
    return WEAK_VOWELS.has(names[i]) && !isSingle && i > 0;
  };

  const lost = new Set();
  scores.forEach((score, i) => {
    if (isI(i)) {
      if (score < getLimit(i)) add(score < 0.5 ? '"I" is missing' : '"I" is weak', getLimit(i) + 1 - score, parts[i].at);
    } else if (names[i] !== names[i - 1] && names[i] !== names[i + 1] && score < (isWeak(i) ? -5 : isSingle ? -2 : -2.5)) {
      lost.add(i);
      if (isSingle) add(`${names[i]} is missing`, -score, parts[i].at);
    }
  });
  if (!isSingle) {
    if (scores[0] < 0 && !isI(0) && !isWeak(0)) add('start missing', -scores[0], parts[0].at);
    if (scores[last] < (isWeak(last) ? -4 : -1)) add('end missing', -scores[last]);
    for (const { word, score } of words) {
      const own = parts.flatMap((part, i) => (part.word === word ? [i] : []));
      const isJoined = names[own[0]] === names[own[0] - 1];
      if (own.some(isI) || isJoined || names[own[0]].startsWith('aʊ')) continue;
      const isLost = own.length >= 3 ? score < -2 || own.filter(i => lost.has(i)).length >= 2 : score < (own[0] === 0 ? -1 : -6);
      const vowel = own.find(i => VOWEL.test(names[i])) ?? own[0];
      if (isLost) add(`word missing: ${own.map(i => names[i]).join('')}`, Math.max(1, -score), parts[vowel].at);
    }
  }
  // A cut "I" can still be heard as one, but it is short: the user rejected 25 of up to 130 ms and kept 21 from 190 ms
  const shortest = /^["“‘'(]*I\b(?!['’])/.test(text) ? 120 : 80;
  if (names[0] === 'aɪ' && /^["“‘'(]*I\b/.test(text) && !isSingle && firstLength < shortest) {
    add('"I" is cut', 2 + (shortest - firstLength) / 10, parts[0].at);
  }
  // Exact silence: the end was faded out too early
  if (deadEnd >= 150) add('end cut', deadEnd / 30);
  const isSame = after.name[0] === names[last][0] || after.name === names[last].at(-1) || (FADING_SOUNDS.has(after.name) && FADES.has(names[last]));
  if (after.value > 0 && !isSame) add(`extra sound at the end: ${after.name}`, 2 + after.value);
  // Recordings before December 2026 have no silence at the end
  if (airAfter >= (deadEnd < 30 ? 100 : 140) && !VOWEL.test(names[last]) && !/^[mnŋlɹzv]$/.test(names[last]) && after.value > -4) {
    add('noise at the end', airAfter / 60);
  }
  if (before.value > 0.5) add(`extra sound at the start: ${before.name}`, 2 + before.value);
  if (startLoudness > -30 && !VOWEL.test(names[0])) add('starts at once', 2);
  return faults;
};

/** Gives a stress to the words that were lost: "aɪ hæv" -> "ˈaɪ hæv". Undefined if that does not help this fault. */
export const stressLost = (sounds, faults) => {
  const places = [...new Set(faults.map(({ at }) => at).filter(at => at !== undefined))].filter(at => !/[ˈˌ]/.test(sounds[at - 1] ?? ''));
  if (places.length === 0) return undefined;
  const stressed = places.sort((a, b) => b - a).reduce((result, at) => `${result.slice(0, at)}ˈ${result.slice(at)}`, sounds);
  return stressed.replace(/ˈaɪɐm/g, 'ˈaɪ æm');
};
