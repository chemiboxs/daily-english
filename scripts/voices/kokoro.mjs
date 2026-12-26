import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import { addLengths, getLengths } from './durations.mjs';
import { LIMITER, getGain } from './loudness.mjs';
import { correctSounds, getSpeed, respell, toVoiceSigns } from './pronunciation.mjs';
import { findWords } from './times.mjs';
import { RATE, cutRelease, findFaults, shortenAir, softenEnd, softenStart } from './quality.mjs';

const { InferenceSession, Tensor } = createRequire(import.meta.url)('onnxruntime-node');
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';

/**
 * A little slower than normal speech, for a learner. The finished recording is slowed down, not the voice: at a slower
 * speed Kokoro also stretches the silence before the text and fills it with voice (github.com/hexgrad/kokoro/issues/344).
 */
const SPEED = 0.9;

/**
 * Kokoro learned from long sentences. Alone, a short text gets sounds that do not belong to it, so it is said after one of
 * these and cut out. They must be long: after "Say the word:" the faults were back. Another one is tried after a fault.
 */
export const LEADS = [
  'Please listen carefully and then say this word:',
  'The next word on our list today is this one:',
  'The teacher smiled and wrote a new word on the board:',
  'There is one more word that you should learn:',
  'I looked at the picture for a moment, and then I said:',
];
/**
 * Said after every text and cut off. At the very end Kokoro swallows a weak last sound ("speaker") or stretches it until it
 * becomes noise ("relief"). It begins with p, because there is a silence before that sound.
 */
const FOLLOWER = 'Please go on, and tell me a little more.';
/** With fewer signs than this, a text is said after another sentence. A longer one is better alone: "I left the keys" lost its I. */
const SHORT = 20;

/** The model measures in steps of 25 ms. */
const STEP = RATE * 0.025;
const SHORT_STEP = RATE * 0.005;
/**
 * The model's times are not exact at the edges: a first sound begins up to 80 ms early, and a last one fades out late
 * (github.com/hexgrad/kokoro/issues/365). So the cut goes on to the silence, but not further than this.
 */
const BEFORE = RATE * 0.12;
const AFTER = RATE * 0.11;
const FADE = RATE * 0.015;
const TAIL = RATE * 0.04; // of silence that stays at the end
const SILENCE = -52; // dB; speech is at about -15, the silence around it below -65

const isSound = sign => /[\p{L}ˈˌ]/u.test(sign);

const isSilent = (audio, at) => {
  const part = audio.subarray(at, at + SHORT_STEP);
  return 10 * Math.log10(part.reduce((sum, value) => sum + value ** 2, 0) / part.length + 1e-10) < SILENCE;
};

const getLoudness = (audio, at) => audio.subarray(at, at + SHORT_STEP).reduce((sum, value) => sum + value ** 2, 0);

/** `signs` are the sounds from `from` to `to`, and `next` is the time of the first sound after them. `start` is where the cut begins. */
const cut = (audio, from, to, next, signs) => {
  let start = from;
  while (start > SHORT_STEP && from - start < BEFORE && !isSilent(audio, start)) start -= SHORT_STEP;
  // In p, t and k there is a silence before the last bit of the sound, so the first silence is not the end
  const hasInnerSilence = /[ptkʧbdɡʤ]/.test(signs.findLast(sign => /\p{L}/u.test(sign)));
  let end = to;
  for (let at = to; at < Math.min(next, to + AFTER); at += SHORT_STEP) {
    if (getLoudness(audio, at) < getLoudness(audio, end)) end = at;
    if (!hasInnerSilence && isSilent(audio, at)) break;
  }
  // Kokoro counts much silence as a part of the last sound
  while (end > start && isSilent(audio, end - TAIL)) end -= SHORT_STEP;
  const part = audio.slice(start, end);
  return { part: part.map((value, i) => value * Math.min(1, i / SHORT_STEP, (part.length - i) / FADE)), start };
};

/** Kokoro sometimes stops between two words without a comma (github.com/hexgrad/kokoro/issues/392). */
const hasLongPause = (signs, lengths) =>
  signs.some((sign, i) => sign === ' ' && isSound(signs[i - 1] ?? '') && isSound(signs[i + 1] ?? '') && lengths[i - 1] + lengths[i] > 10);

/** Loads the voice model. The first time it downloads about 330 MB into scripts/voices/model. */
export const loadModel = async () => {
  env.cacheDir = path.join(import.meta.dirname, 'model');
  const folder = path.join(env.cacheDir, MODEL);
  const file = path.join(folder, 'onnx/model.onnx');
  if (!fs.existsSync(file)) await KokoroTTS.from_pretrained(MODEL, { dtype: 'fp32', device: 'cpu' });
  const session = await InferenceSession.create(addLengths(fs.readFileSync(file)), {});
  const numbers = JSON.parse(fs.readFileSync(path.join(folder, 'tokenizer.json'), 'utf8')).model.vocab;

  // Of kokoro-js only the step from text to sounds is used
  let raw = '';
  const reader = new KokoroTTS(
    async () => ({ waveform: { data: new Float32Array(1) } }),
    sounds => {
      raw = sounds;
      return { input_ids: { dims: [1, 3] } };
    },
  );
  /** `rulesFor` is the text whose pronunciation rules are used. */
  const getSounds = async (text, voice, rulesFor = text) => {
    await reader.generate(respell(text), { voice });
    return correctSounds(rulesFor, raw, voice);
  };

  const followers = new Map();
  const getFollower = async voice => {
    if (!followers.has(voice)) followers.set(voice, await getSounds(FOLLOWER, voice));
    return followers.get(voice);
  };

  const styles = new Map();
  /** Each length of text has its own row in the voice file: the first one is for one sign. */
  const getStyle = (voice, length) => {
    if (!styles.has(voice)) {
      const bytes = fs.readFileSync(path.join(import.meta.dirname, `node_modules/kokoro-js/voices/${voice}.bin`));
      styles.set(voice, new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)));
    }
    return styles.get(voice).slice((length - 1) * 256, length * 256);
  };

  /** Speaks `before`, `sounds` and the follower as one text and returns only `sounds`, cut where the model says that they are. */
  const speak = async (sounds, voice, before = '', speed = 1, sizes = undefined) => {
    const toSigns = text => [...toVoiceSigns(text, voice)].filter(sign => sign in numbers);
    const lead = before ? [...toSigns(before.trim()), ' '] : [];
    const own = toSigns(sounds.trim());
    const signs = [...lead, ...own, ' ', ...toSigns(await getFollower(voice))];
    const ids = [0, ...signs.map(sign => numbers[sign]), 0];
    const result = await session.run({
      input_ids: new Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
      style: new Tensor('float32', getStyle(voice, signs.length), [1, 256]),
      speed: new Tensor('float32', [speed], [1]),
    });
    const audio = result.waveform.data;
    const lengths = getLengths(result);
    const getTime = count => lengths.slice(0, count).reduce((sum, length) => sum + length, 0) * STEP;
    if (getTime(ids.length) !== audio.length) throw new Error('The lengths of the sounds do not match the audio');
    // The first number is the silence before the text
    const from = getTime(1 + lead.length + own.findIndex(isSound));
    const to = getTime(1 + lead.length + own.findLastIndex(isSound) + 1);
    const { part, start } = cut(audio, from, to, getTime(1 + lead.length + own.length + 1), own);
    const places = sizes && findWords(own, sizes);
    const isLetterD = /^dˈiː\P{L}*$/u.test(sounds.trim());
    const isReleased = /^ˈɛ[mn]ᵊ\P{L}*$/u.test(sounds.trim());
    return {
      // Heart's letter D sounds like T
      audio: isLetterD && voice.startsWith('a') ? softenStart(part) : isReleased ? cutRelease(part) : part,
      length: ((to - from) / RATE) * 1000,
      times: places && getTimes(places.map(place => getTime(1 + lead.length + place) - start), part.length),
      isPaused: hasLongPause(own, lengths.slice(1 + lead.length)),
    };
  };

  const leads = new Map();
  const getLeads = async voice => {
    if (!leads.has(voice)) {
      const sounds = [];
      for (const lead of LEADS) sounds.push(await getSounds(lead, voice));
      leads.set(voice, sounds);
    }
    return leads.get(voice);
  };

  /** A single word needs a capital letter and a period to sound finished. */
  const getSoundsOf = ({ text, isWord }, voice) => getSounds(isWord ? `${text[0].toUpperCase()}${text.slice(1)}.` : text, voice, text);

  /** How many signs each word has, for the times of the words. Undefined if they are not needed. */
  const getSizes = async (words, voice) => {
    if (!words) return undefined;
    const sizes = [];
    for (const word of words) sizes.push([...(await getSounds(word, voice))].filter(isSound).length || 1);
    return sizes;
  };

  /**
   * Writes the recording. Returns the sounds that were spoken and the faults that are left.
   * Another `attempt` begins with another sentence, for a text that still sounds wrong. `sounds` are other sounds than usual, and
   * `keepEnd` leaves the end as it is, because softening it can cut it.
   */
  const record = async ({ text, isWord, words, attempt = 0, sounds: changed, keepEnd = false }, voice, file) => {
    const sizes = await getSizes(words, voice);
    const sounds = changed ?? (await getSoundsOf({ text, isWord }, voice));
    const before = await getLeads(voice);
    const ways = [...sounds].length < SHORT ? [...before, ''] : ['', ...before];
    let best;
    // The first attempt tries all of them, and each later one begins with the next
    const start = attempt % ways.length;
    for (const way of attempt === 0 ? ways : ways.slice(start, start + 1)) {
      const { audio, length, isPaused, times } = await speak(sounds, voice, way, getSpeed(text, voice), sizes);
      const short = shortenAir(audio, sounds);
      for (const version of keepEnd ? [audio] : [audio, short, softenEnd(short, sounds)]) {
        if (!version) continue;
        // A scratch before n, m, l, r and w is nearly always a false alarm
        const { 'noise before': _, ...faults } = findFaults(version, sounds, length, 0.35);
        if (isPaused) faults['long pause'] = 3;
        const size = Object.values(faults).reduce((sum, value) => sum + value, 0);
        if (!best || size < best.size) best = { audio: version, faults, size, times };
      }
      if (best.size === 0) break;
    }
    await saveRecording(best.audio, file);
    return { sounds, faults: Object.keys(best.faults), times: best.times };
  };

  /** One text after the sentence number `lead` of LEADS, or alone. `change` has other sounds or another speed, only this time. */
  const speakAfter = async (job, voice, lead, change = {}) => {
    const sounds = change.sounds ?? (await getSoundsOf(job, voice));
    const before = lead === undefined ? '' : (await getLeads(voice))[lead];
    return { sounds, ...(await speak(sounds, voice, before, change.speed ?? getSpeed(job.text, voice), await getSizes(job.words, voice))) };
  };

  /** The end of `sentence`, which must be `text`. */
  const speakEnd = async (sentence, text, voice) => {
    const all = (await getSounds(sentence, voice, text)).split(' ');
    const count = (await getSounds(text, voice)).split(' ').length;
    return speak(all.slice(-count).join(' '), voice, all.slice(0, -count).join(' '), getSpeed(text, voice));
  };
  return Object.assign(record, { getSoundsOf, speakAfter, speakEnd });
};

/** Silence around every recording. */
const [SILENCE_BEFORE, SILENCE_AFTER] = [RATE * 0.05, RATE * 0.1];

/** Milliseconds in the finished file: when each word begins, and its length. */
const getTimes = (starts, length) => {
  const toMs = at => Math.round((at / RATE / SPEED) * 1000);
  return [...starts.map(start => toMs(Math.max(0, SILENCE_BEFORE + start))), toMs(SILENCE_BEFORE + length + SILENCE_AFTER)];
};

/** All recordings are equally loud, with the same silence around them. Nothing is cut here: a quiet first sound was lost. */
const finish = audio => {
  const peak = audio.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  if (!(peak > 0.02)) throw new Error('The recording is silent');
  const gain = getGain(audio);
  const result = new Float32Array(SILENCE_BEFORE + audio.length + SILENCE_AFTER);
  audio.forEach((value, i) => (result[SILENCE_BEFORE + i] = value * gain));
  return result;
};

/** Writes under a temporary name first, so an interrupted run never leaves half a recording. */
const encode = (audio, file) =>
  new Promise((resolve, reject) => {
    const input = ['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-'];
    const output = ['-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', '-f', 'ipod', `${file}.tmp`];
    const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...input, '-af', `atempo=${SPEED},${LIMITER}`, ...output]);
    ffmpeg.on('error', reject);
    ffmpeg.on('close', code => {
      if (code) return reject(new Error(`ffmpeg stopped with code ${code}`));
      fs.renameSync(`${file}.tmp`, file);
      resolve();
    });
    ffmpeg.stdin.end(Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength));
  });

export const saveRecording = (audio, file) => encode(finish(audio), file);
