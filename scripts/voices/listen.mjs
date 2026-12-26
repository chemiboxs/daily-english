// Listens to the recordings: a speech recogniser writes down what it hears, and that must sound like the text.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { env, pipeline } from '@huggingface/transformers';
import { phonemize } from 'phonemizer';
import { loadTinyAsr } from './tinyasr.mjs';

const ACCENTS = { a: 'en-us', b: 'en' };

/** TinyASR writes "ten" as "10". */
const NUMBERS = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };

/** "Two" and "too" are the same here, and so are "use to" and "used to", spelling, stress and the t in "water". */
const getSounds = async (text, voice) => {
  const written = text.replace(/\b\d+\b/g, number => NUMBERS[number] ?? number);
  const plain = written.toLowerCase().replace(/\bused to\b/g, 'use to').replace(/’/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
  const sounds = (await phonemize(plain, ACCENTS[voice[0]])).join(' ');
  return sounds.replace(/[^\p{L}]|[ˈˌː]/gu, '').replace(/ɾ/g, 't').replace(/[ᵻɪ]/g, 'i').replace(/ɔ/g, 'ɑ');
};

/** Loads the free recognisers Whisper and TinyASR. The first time it downloads about 290 MB into scripts/voices/model. */
export const loadListener = async () => {
  env.cacheDir = path.join(import.meta.dirname, 'model');
  const hear = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-small.en', {
    dtype: 'q8',
    device: 'cpu',
  });

  /** Returns what was heard, or undefined if it sounds like the text. */
  const listen = async (file, text, voice) => {
    // Whisper needs a moment of silence before a short word
    const options = ['-af', 'adelay=300', '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'];
    const { stdout, status } = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, ...options], { maxBuffer: 1e9 });
    if (status !== 0) throw new Error(`${file} cannot be played`);
    const audio = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
    const heard = (await hear(audio, { max_new_tokens: 60 })).text.trim();
    return (await getSounds(heard, voice)) === (await getSounds(text, voice)) ? undefined : heard || 'nothing';
  };
  const hearAgain = await loadTinyAsr();
  /** The same with TinyASR. It is less sure with single words, so alone it is only a hint. */
  const listenAgain = async (file, text, isWord, voice) => {
    const heard = hearAgain(file, isWord);
    return (await getSounds(heard, voice)) === (await getSounds(text, voice)) ? undefined : heard || 'nothing';
  };
  return Object.assign(listen, { whisper: hear, listenAgain });
};
