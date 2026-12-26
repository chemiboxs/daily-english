// A second listener: TinyASR, the free recogniser of Telegram. It mishears other things than Whisper, so it finds more.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

const SOURCE = 'https://raw.githubusercontent.com/dkaraush/tinyasr/39021c5372df3d311c9968583c60331e03ab097b';
/** Checked after the download, because one of them is a program. */
const FILES = {
  'web/tinyasr.wasm': 'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7',
  'models/en-ru-uk.tzf.gz': '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53',
  'models/silero_vad.onnx.gz': '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
};
const RATE = 16000;

const load = async name => {
  const file = path.join(import.meta.dirname, 'model/tinyasr', path.basename(name));
  if (!fs.existsSync(file)) {
    const response = await fetch(`${SOURCE}/${name}`);
    if (!response.ok) throw new Error(`${name} cannot be downloaded (${response.status})`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  const bytes = fs.readFileSync(file);
  if (createHash('sha256').update(bytes).digest('hex') !== FILES[name]) {
    throw new Error(`${file} is damaged. Delete it and start again`);
  }
  return name.endsWith('.gz') ? gunzipSync(bytes) : bytes;
};

const read = file => {
  const options = ['-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'];
  const { stdout, status } = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, ...options], { maxBuffer: 1e9 });
  if (status !== 0) throw new Error(`${file} cannot be played`);
  const audio = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
  const peak = audio.reduce((max, value) => Math.max(max, Math.abs(value)), 0) || 1;
  return audio.map(value => (value * 0.6) / peak);
};

const join = (...parts) => {
  const all = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};
const silence = seconds => new Float32Array(RATE * seconds);

/** Returns a function that writes down what it hears. The first time about 36 MB are downloaded. */
export const loadTinyAsr = async () => {
  const bytes = {};
  for (const name of Object.keys(FILES)) bytes[name] = await load(name);
  const { instance } = await WebAssembly.instantiate(bytes['web/tinyasr.wasm'], { env: { now: () => performance.now() / 1000 } });
  const asr = instance.exports;
  const put = data => {
    const at = asr.tinyasr_alloc(data.byteLength);
    new Uint8Array(asr.memory.buffer).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), at);
    return at;
  };
  const getText = at => {
    const memory = new Uint8Array(asr.memory.buffer);
    return Buffer.from(memory.subarray(at, memory.indexOf(0, at))).toString();
  };
  const problem = put(new Uint8Array(512));
  const [words, voices] = [bytes['models/en-ru-uk.tzf.gz'], bytes['models/silero_vad.onnx.gz']];
  const models = asr.tinyasr_load(put(words), words.byteLength, put(voices), voices.byteLength, problem, 512);
  if (!models) throw new Error(`TinyASR: ${getText(problem)}`);
  const language = put(Buffer.from('en\0'));

  const hear = audio => {
    const file = asr.tinyasr_file_new(models, language, 0, problem, 512);
    if (!file) throw new Error(`TinyASR: ${getText(problem)}`);
    const at = put(audio);
    asr.tinyasr_file_push(file, at, audio.length);
    asr.tinyasr_dealloc(at, audio.byteLength);
    asr.tinyasr_file_finish(file);
    const heard = [];
    for (let part = asr.tinyasr_file_next(file); part; part = asr.tinyasr_file_next(file)) heard.push(...JSON.parse(getText(part)));
    asr.tinyasr_file_free(file);
    return heard.map(({ text }) => text).join(' ').trim();
  };

  // Many single words are taken for noise and not heard at all, so "Please listen, the word is:" is played before them
  const intro = read(path.join(import.meta.dirname, 'intro.m4a'));
  return (file, isWord) => {
    if (!isWord) return hear(join(silence(0.3), read(file), silence(0.5)));
    return hear(join(silence(0.2), intro, silence(0.1), read(file), silence(0.6))).replace(/^.*?\bword(?:'s| is)?\b[^\p{L}\d]*/iu, '');
  };
};
