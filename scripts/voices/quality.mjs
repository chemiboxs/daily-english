// Finds sounds that do not belong to a word. The voice adds them mostly to short texts: "a speak", "oned", "haff".
import { spawnSync } from 'node:child_process';

export const RATE = 24000;
export const readRecording = file => {
  const options = ['-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'];
  const { stdout, status } = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, ...options], { maxBuffer: 1e9 });
  if (status !== 0) throw new Error(`${file} cannot be played`);
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
};

/** Everything is measured in steps of 5 ms. */
const STEP = RATE * 0.005;
const MS = 5;

/** Leaves the tones below `limit`. Going there and back keeps them in place. */
const keepLow = (audio, limit) => {
  const low = Float32Array.from(audio);
  const share = 1 - Math.exp((-2 * Math.PI * limit) / RATE);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < low.length; i++) low[i] = low[i - 1] + share * (low[i] - low[i - 1]);
    for (let i = low.length - 2; i >= 0; i--) low[i] = low[i + 1] + share * (low[i] - low[i + 1]);
  }
  return low;
};

/** Loudness of every step in decibels. */
const measure = audio =>
  Array.from({ length: Math.floor(audio.length / STEP) }, (_, step) => {
    let sum = 0;
    for (let i = step * STEP; i < (step + 1) * STEP; i++) sum += audio[i] ** 2;
    return 10 * Math.log10(sum / STEP + 1e-9);
  });

const max = values => values.reduce((most, value) => Math.max(most, value), -Infinity);
const countMs = (values, isCounted) => values.filter(isCounted).length * MS;

/** A sentence gets quieter at the end, so its last voice is compared only with this much before it. */
const SENTENCE_END = 500 / MS;
/** Low tones above this are still voice, in dB. */
const FADING = -42;
const isSentence = sounds => /\S\s+\S/.test(sounds);

/** Loud voice in `low` (below 1.2 kHz), hiss and clicks in `high` (above 2.5 kHz). */
const listen = (audio, sounds = '') => {
  const peak = max(audio.map(Math.abs));
  const loud = audio.map(value => (value * 0.85) / peak);
  const middle = keepLow(loud, 2500);
  const low = measure(keepLow(loud, 1200));
  const high = measure(loud.map((value, i) => value - middle[i]));
  const all = low.map((value, step) => Math.max(value, high[step]));
  const loudest = max(isSentence(sounds) ? low.slice(-SENTENCE_END) : low);
  const lastVoice = low.findLastIndex(value => value > loudest - 14);
  const isHeard = value => value > max(all) - 34;
  return { low, high, all, lastVoice, start: all.findIndex(isHeard), end: all.findLastIndex(isHeard) };
};

export const getLength = audio => {
  const { start, end } = listen(audio);
  return (end - start) * MS;
};

/** With the mark under n and l that makes them a syllable: "button". */
const VOWEL = /[aeiouɪʊəɚɜɔɑɐʌɛæɒᵊᵻY\u0329]/;

/** The first and the last sound. */
const getEnds = sounds => {
  // The marks for stress and length count as letters too
  const letters = sounds.replace(/[ˈˌː]/g, '').match(/\p{L}/gu) ?? [];
  return [letters[0], letters.at(-1)];
};

/** A weak first vowel, like in "about", is quieter than the rest and must stay as it is. */
const startsWithStrongVowel = sounds => /^\P{L}*[ˈˌ]/u.test(sounds) && VOWEL.test(getEnds(sounds)[0]);

/** The parts of the text that have a vowel, split at the sounds in `between`. */
const countParts = (sounds, between) => sounds.split(between).filter(part => VOWEL.test(part)).length;
const countSyllables = sounds => countParts(sounds, /[^\p{L}\p{M}ˈˌː]+|[ptkbdɡʧʤfθsʃhvzðʒʔ]/u);

/** Stretches of loud voice as [first step, last step]. */
const findVoices = (low, limit) => {
  const voices = [];
  low.forEach((value, step) => {
    if (value <= limit) return;
    if (voices.length && step - voices.at(-1)[1] <= 3) voices.at(-1)[1] = step;
    else voices.push([step, step]);
  });
  return voices.filter(([from, to]) => to - from >= 3);
};

/** The voice before a stop ("a cook"), but never a syllable of the text: there must be more voices than syllables. */
const findHum = ({ low, high }, sounds) => {
  const isVoiceless = /[ptkʧ]/.test(getEnds(sounds)[0]);
  const [hum, next, ...others] = findVoices(
    // The air after p, t and k is no voice
    low.map((value, step) => (value > high[step] + 3 ? value : -90)),
    isVoiceless ? -32 : max(low) - 17,
  );
  if (!next || others.length + 2 <= countSyllables(sounds) || hum[1] - hum[0] > 20) return undefined;
  // The burst of a p is low too, but shorter
  if (isVoiceless && hum[1] - hum[0] < 6) return undefined;
  return { end: hum[1], next: next[0] };
};

/**
 * Step at which a text that starts with one of these sounds really begins. The voice before it is not needed:
 * "a speak", "a blue". Undefined if the start is a sound that cannot be separated.
 */
const findRealStart = (heard, sounds) => {
  const { low, high, all, start } = heard;
  const [first] = getEnds(sounds);
  if (/[sʃfθ]/.test(first)) {
    const hiss = high.findIndex((value, step) => step >= start && value > -42 && value > low[step] + 3);
    const clean = low.findIndex((value, step) => step >= hiss && value < -30);
    // A soft f may not be found, and the next hiss is not the start any more: "flats"
    return hiss >= 0 && clean >= 0 && clean - hiss < 12 && clean - start < 40 ? clean : undefined;
  }
  if (/[ptkbdɡʧʤ]/.test(first)) {
    // Voice, silence, a burst of air, the vowel: everything after the voice belongs to the text
    const hum = findHum(heard, sounds);
    if (!hum) return undefined;
    const burst = high.findIndex((value, step) => step > hum.end + 1 && value > -38 && value > low[step]);
    let silence = hum.end;
    const limit = burst < 0 ? hum.next : Math.min(burst, hum.next);
    for (let step = hum.end; step < limit; step++) if (all[step] < all[silence]) silence = step;
    return silence;
  }
  if (startsWithStrongVowel(sounds)) {
    const isSteady = step => low[step] > max(low.slice(step, step + 25)) - 3;
    const steady = low.findIndex((_, step) => step >= start && isSteady(step));
    return steady - start < 24 ? steady : undefined;
  }
  return undefined;
};

/**
 * True if the first consonant is probably cut: "Glasses" -> "asses". Recordings before December 2026 have no silence at the
 * start, and the recognisers often guess the missing sound. A vowel may begin loudly.
 */
export const startsAtOnce = (audio, text) => {
  const start = audio.subarray(0, RATE * 0.01);
  const loudness = 10 * Math.log10(start.reduce((sum, value) => sum + value ** 2, 0) / start.length + 1e-10);
  return loudness > -30 && /^[^\p{L}]*[bcdfgjklmnpqrstvwxyz]/iu.test(text);
};

/**
 * True if a text that ends softly (n, m, l, r, w, y) ends with a hiss: "in" -> "ins". Before December 2026 the first sound of
 * the next sentence was sometimes left in, and both recognisers ignore it.
 */
export const hissesAtEnd = (audio, text) => {
  if (!/(?:[nmlrwy]e?|ng)[^\p{L}]*$/iu.test(text)) return false;
  const step = RATE * 0.01;
  const steps = [];
  for (let at = 0; at + step <= audio.length; at += step) {
    let sum = 0;
    let change = 0;
    for (let i = at + 1; i < at + step; i++) {
      sum += audio[i] ** 2;
      change += (audio[i] - audio[i - 1]) ** 2;
    }
    // A hiss changes much faster than a voice
    steps.push({ loudness: 10 * Math.log10(sum / step + 1e-10), isHiss: change > 0.8 * sum });
  }
  const end = steps.findLastIndex(({ loudness }) => loudness >= -38) + 1;
  const hiss = [];
  for (let i = end - 1; i >= 0 && steps[i].isHiss && steps[i].loudness > -45; i--) hiss.push(steps[i].loudness);
  return hiss.length >= 5 && Math.max(...hiss) >= -35;
};

/** The air after a final p, t or k as [first step, last step]: the last hiss, which comes after a silence. */
const findLastAir = ({ high, lastVoice }) => {
  const last = high.findLastIndex(value => value > -40);
  let first = last;
  while (first > lastVoice && max(high.slice(first - 2, first)) > -42) first--;
  return first > lastVoice + 2 ? [first, last] : undefined;
};

/** In "fixed" and "thoughts" the last sounds are one long hiss, which must stay. */
const endsWithSingleStop = sounds => /[^ptkbdɡfθsʃʧʔ][ˈˌː]*[ptk][^\p{L}]*$/u.test(sounds);

export const getAirAfter = audio => {
  const [first, last] = findLastAir(listen(audio)) ?? [0, 0];
  return (last - first) * MS;
};

/** "kept", "helped". Not "worked": there the hiss is a part of the k, and without it the word sounds like "works". */
const endsWithPt = sounds => /pt[^\p{L}]*$/u.test(sounds);

/** Shortens a long air after a final p, t or k: "cookhh". In "kept" more of it stays, or the t is lost. */
export const shortenAir = (audio, sounds) => {
  const [first, last] = findLastAir(listen(audio)) ?? [];
  const isPt = endsWithPt(sounds);
  if (first === undefined || !(isPt || endsWithSingleStop(sounds))) return audio;
  if ((last - first) * MS < (isPt ? 110 : 60)) return audio;
  const [from, FADE] = [first * STEP + RATE * (isPt ? 0.05 : 0.03), RATE * 0.045];
  return audio.map((value, i) => (i <= from ? value : value * Math.max(0, 1 - (i - from) / FADE) ** 1.5));
};

/**
 * Makes the last s, t, f or "dge" quieter by `quiet` dB, and shorter than `keep` ms. Everything after the last voice counts as
 * this sound, also a buzz before a t.
 */
export const softenLast = (audio, { quiet = 0, keep = Infinity }) => {
  const step = RATE * 0.01;
  const steps = Array.from({ length: Math.floor(audio.length / step) }, (_, k) => {
    let [sum, change] = [0, 0];
    for (let i = k * step + 1; i < (k + 1) * step; i++) {
      sum += audio[i] ** 2;
      change += (audio[i] - audio[i - 1]) ** 2;
    }
    return { loudness: 10 * Math.log10(sum / step + 1e-10), isHiss: change > 0.6 * sum };
  });
  const top = steps.reduce((most, { loudness }) => Math.max(most, loudness), -100);
  // A last n, as in "bent", is much quieter than the vowel
  const from = (steps.findLastIndex(({ loudness, isHiss }) => !isHiss && loudness > top - 22) + 1) * step;
  const [share, BLEND, FADE] = [10 ** (-quiet / 20), RATE * 0.008, RATE * 0.03];
  return audio.map((value, i) => {
    if (i < from) return value;
    const softer = 1 - (1 - share) * Math.min(1, (i - from) / BLEND);
    return value * softer * Math.min(1, Math.max(0, 1 - (i - from - (keep / 1000) * RATE) / FADE));
  });
};

/** Turns down the burst at the start of a "d" that is as loud as in "t". */
export const softenStart = audio => {
  const peak = audio.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  const first = audio.findIndex(value => Math.abs(value) > peak * 0.05);
  const [BURST, RISE] = [RATE * 0.026, RATE * 0.012];
  return audio.map((value, i) => value * Math.min(1, 0.4 + 0.6 * Math.max(0, (i - first - BURST) / RISE)));
};

/** "emᵊ" for the letter M: ends where the mouth begins to open again. Later it would be "Emma". */
export const cutRelease = audio => {
  const share = limit => 1 - Math.exp((-2 * Math.PI * limit) / RATE);
  let [low, middle] = [0, 0];
  const heard = audio.map(value => {
    low += share(700) * (value - low);
    middle += share(700) * (value - low - middle);
    return value - low - middle;
  });
  const levels = Array.from({ length: Math.floor(heard.length / STEP) }, (_, i) =>
    Math.sqrt(heard.subarray(i * STEP, (i + 1) * STEP).reduce((sum, value) => sum + value ** 2, 0) / STEP),
  );
  const top = max(levels);
  const hum = levels.findIndex((value, i) => i > levels.indexOf(top) && value <= top * 0.35);
  let quiet = hum;
  const opens = levels.findIndex((value, i) => {
    if (hum < 0 || i < hum) return false;
    if (value < levels[quiet]) quiet = i;
    return value > levels[quiet] * 1.5 && levels[i + 1] > levels[quiet] * 1.5;
  });
  if (opens < 0) return audio;
  const [from, FADE] = [opens * STEP, RATE * 0.02];
  return audio.slice(0, from + FADE).map((value, i) => value * Math.min(1, 1 - (i - from) / FADE));
};

/** Fades out a click, hiss or breath after a text that ends with a vowel, m, n, ng or v. */
export const softenEnd = (audio, sounds) => {
  const [, last] = getEnds(sounds);
  if (!VOWEL.test(last) && !/[mnŋvðɹl]/.test(last)) return undefined;
  const { low: voice, high, lastVoice } = listen(audio, sounds);
  const hum = high.slice(Math.max(0, lastVoice - 24), lastVoice - 8).sort((a, b) => a - b)[8] ?? -45;
  const noise = high.findIndex((value, step) => step > lastVoice - 8 && value > (VOWEL.test(last) || /[ɹl]/.test(last) ? -42 : hum + 4));
  const from = (noise < 0 || noise > lastVoice + 3 ? lastVoice + 1 : noise - 1) * STEP;
  // The last word of a sentence can fade slowly or creak, and a creak has high tones like a breath
  if (isSentence(sounds) && countMs(voice.slice(from / STEP + 6), value => value > FADING) > 50) return undefined;
  const low = keepLow(audio, 900);
  const [BLEND, FADE] = [RATE * 0.01, RATE * 0.06];
  // A "v" is a quiet hiss together with the voice. Without it "five" ends too early, and all of it sounds like "fife"
  const [HISS, HOLD] = last === 'v' ? [0.35, RATE * 0.07] : [0, 0];
  return audio.map((value, i) => {
    if (i <= from) return value;
    const share = Math.min(1, (i - from) / BLEND);
    const soft = low[i] + (value - low[i]) * HISS;
    return (value * (1 - share) + soft * share) * Math.min(1, Math.max(0, 1 - (i - from - HOLD) / FADE));
  });
};

/** Stretches of loud voice. They are divided by consonants like k and s, and by pauses. */
const countVoiced = (low, first) => {
  let count = 0;
  let from = -1;
  low.forEach((value, step) => {
    if (value > -28) {
      if (from < 0) from = step;
    } else if (value < -32 || step === low.length - 1) {
      const length = from < 0 ? 0 : (step - from) * MS;
      // The mouth hums before b, d and g opens, which is no syllable
      const isHum = count === 0 && /[bdɡʤ]/.test(first) && length < 110;
      if (length >= 35 && !isHum) count++;
      from = -1;
    }
  });
  return count;
};

/**
 * Faults of a recording with the sounds that were spoken. A bigger number is a worse fault; below 1 it is not listed.
 * `usualLength` finds a word that was cut too early or too late.
 */
export const findFaults = (audio, sounds, usualLength, tolerance) => {
  const [first, last] = getEnds(sounds);
  const heard = listen(audio, sounds);
  const { low, high, all, lastVoice, start, end } = heard;
  const faults = {};

  // "speak up": a rest of the extra word
  const expected = countSyllables(sounds);
  const extra = countVoiced(low, first) - expected;
  if (extra > 0) faults['extra syllable'] = extra * 5;

  // "a speak", "a blue": voice before the first consonant
  if (/[sʃfθptkbdɡʧʤ]/.test(first)) {
    const real = findRealStart(heard, sounds) ?? start;
    faults['voice before'] = countMs(low.slice(0, real), value => value > -26) / 15;
  }
  // "ook" instead of "cook"
  if (/[ptkʧ]/.test(first)) {
    const voice = findVoices(low.slice(start), -26).find(([from, to]) => to - from >= 8);
    const air = countMs(all.slice(start, start + (voice?.[0] ?? 0)), value => value > -46);
    if (air < 25) faults['start missing'] = 3;
  }
  // "key" instead of "cookie"
  if (findVoices(low, -30).length < countParts(sounds, /[pkfθsʃʧʔ]/)) faults['syllable missing'] = 3;
  // "uh-I": a creak, or a weak beginning and then a jump
  if (startsWithStrongVowel(sounds)) {
    const beginning = low.slice(start + 3, start + 11);
    const jump = max(low.slice(start + 11, start + 32)) - beginning.reduce((sum, value) => sum + value, 0) / beginning.length;
    faults['uneven start'] = jump / 4;
  }
  // "noun" with a scratch before it
  if (/[mnlɹrwjv]/.test(first)) faults['noise before'] = (max(high.slice(start, start + 14)) + 48) / 20;

  const after = high.slice(lastVoice + 3, lastVoice + 50);
  // "oned"
  if (/[mnŋ]/.test(last)) {
    const hum = high.slice(Math.max(0, lastVoice - 20), lastVoice - 6).sort((a, b) => a - b);
    const click = max(high.slice(Math.max(0, lastVoice - 5), lastVoice + 14));
    if (click > -38) faults.click = (click - hum[Math.floor(hum.length / 2)]) / 8;
  }
  // Cut off too early: the last consonant is missing
  const heardAfter = (limit, from) => countMs(high.slice(lastVoice + from, lastVoice + 60), value => value > limit);
  if (/[ptkʧ]/.test(last) && heardAfter(-42, 4) < 10) faults['end missing'] = 3;
  if (/[sʃ]/.test(last) && heardAfter(-38, 0) < 50) faults['end missing'] = 3;
  // "sit-uh"
  if (/[ptkʧ]/.test(last)) {
    const closed = low.findIndex((value, step) => step > lastVoice && value < -38);
    if (closed >= 0) faults['voice after'] = countMs(low.slice(closed), value => value > -32) / 20;
  }
  // "cookhh"
  if (endsWithSingleStop(sounds)) faults['air after'] = getAirAfter(audio) / 110;
  // "haff"
  if (/[vð]/.test(last)) faults.hiss = countMs(after, value => value > -32) / 40;
  if (/[zʒ]/.test(last)) faults.hiss = countMs(after, value => value > -32) / 120;
  // A breath after "now", "ors"
  const isVoice = step => isSentence(sounds) && low[lastVoice + 3 + step] > FADING;
  if (VOWEL.test(last) || /[ɹl]/.test(last)) faults.breath = countMs(after, (value, step) => value > -40 && !isVoice(step)) / 30;

  const share = ((end - start) * MS) / usualLength;
  // The usual length can include a sound that does not belong there, so a shorter text is less suspicious
  faults.length = share > 1 ? (share - 1) / tolerance : (1 - share) / (tolerance * 2.8);
  return Object.fromEntries(Object.entries(faults).filter(([, size]) => size > 1));
};
