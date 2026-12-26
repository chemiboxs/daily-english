// Judges one short word better than "what do you hear?". Whisper writes "won" as "1" and "saw" as "So", so it is asked
// another question: how well does the recording fit the right word, compared with words that sound alike?
import { Tensor } from '@huggingface/transformers';
import { phonemize } from 'phonemizer';
import { RATE } from './quality.mjs';

const WHISPER_RATE = 16000;
const RIVALS = 9;
const BEFORE = ' The word is';

const toWhisperRate = audio => {
  const step = RATE / WHISPER_RATE;
  return Float32Array.from({ length: Math.floor(audio.length / step) }, (_, i) => {
    const place = Math.floor(i * step);
    const share = i * step - place;
    return audio[place] * (1 - share) + (audio[place + 1] ?? 0) * share;
  });
};

const setLoudness = (audio, target = 0.12) => {
  const loudness = Math.sqrt(audio.reduce((sum, value) => sum + value ** 2, 0) / audio.length);
  return audio.map(value => (value * target) / loudness);
};

/** Number of sounds that have to be changed to get from one word to the other. */
const getDistance = (from, to) => {
  let row = Array.from({ length: to.length + 1 }, (_, i) => i);
  [...from].forEach((sound, i) => {
    const next = [i + 1];
    [...to].forEach((other, j) => next.push(Math.min(row[j + 1] + 1, next[j] + 1, row[j] + (sound === other ? 0 : 1))));
    row = next;
  });
  return row.at(-1);
};

/**
 * `whisper` is the recognizer of listen.mjs, `intro` the voice saying "The word is", `words` all single words of the app.
 * The judge returns { fit, rival }: above 1.5 is good, below 0 the recording sounds more like the rival.
 */
export const createJudge = async ({ whisper, intro, words, accent }) => {
  const { model, processor, tokenizer } = whisper;
  const sounds = new Map();
  for (const word of words) {
    sounds.set(word, (await phonemize(word.toLowerCase(), accent)).join('').replace(/[^\p{L}ː]/gu, ''));
  }
  const start = tokenizer.model.convert_tokens_to_ids(['<|startoftranscript|>', '<|notimestamps|>']);
  const before = tokenizer.encode(BEFORE, { add_special_tokens: false });
  const introduction = toWhisperRate(setLoudness(intro));

  return async (audio, text) => {
    const word = toWhisperRate(setLoudness(audio));
    const all = new Float32Array(1600 + introduction.length + word.length + 4800);
    all.set(introduction, 1600);
    all.set(word, 1600 + introduction.length);
    const { input_features } = await processor(all);
    const encoded = await model.sessions.model.run({ input_features: input_features.ort_tensor });
    const encoder_outputs = new Tensor(encoded.last_hidden_state);

    const rate = async candidate => {
      const tokens = tokenizer.encode(` ${candidate}.`, { add_special_tokens: false });
      const ids = [...start, ...before, ...tokens].map(BigInt);
      const decoder_input_ids = new Tensor('int64', BigInt64Array.from(ids), [1, ids.length]);
      const { logits } = await model({ encoder_outputs, decoder_input_ids });
      const size = logits.dims[2];
      return tokens.reduce((sum, token, i) => {
        const from = (start.length + before.length + i - 1) * size;
        const values = logits.data.subarray(from, from + size);
        const highest = values.reduce((most, value) => Math.max(most, value), -Infinity);
        const total = values.reduce((part, value) => part + Math.exp(value - highest), 0);
        return sum + values[token] - highest - Math.log(total);
      }, 0);
    };

    const own = sounds.get(text) ?? '';
    const rivals = [...sounds]
      .filter(([, other]) => other !== own)
      .map(([other, theirs]) => [other, getDistance(own, theirs) / Math.max(own.length, theirs.length)])
      .sort((a, b) => a[1] - b[1])
      .slice(0, RIVALS);
    const mine = await rate(text);
    let best = { value: -Infinity };
    for (const [other] of rivals) {
      const value = await rate(other);
      if (value > best.value) best = { value, other };
    }
    return { fit: mine - best.value, rival: best.other };
  };
};
