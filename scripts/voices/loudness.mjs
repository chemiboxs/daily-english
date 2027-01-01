import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

// Makes all recordings equally loud. The loudest moment says little: one sharp "b" can be loud in a quiet sentence.
const TARGET = -17; // dB, the usual loudness of the speech itself, without pauses
const FRAME = 480; // 20 ms at 24,000 values per second

/** The loudness of the speech in dB. Pauses don't count. */
export const getLoudness = audio => {
  const frames = [];
  for (let start = 0; start + FRAME <= audio.length; start += FRAME) {
    let sum = 0;
    for (let i = start; i < start + FRAME; i++) sum += audio[i] ** 2;
    frames.push(sum / FRAME);
  }
  const loudest = frames.reduce((max, value) => Math.max(max, value), 0);
  const speech = frames.filter(value => value > loudest / 1000);
  return 10 * Math.log10(speech.reduce((sum, value) => sum + value, 0) / speech.length);
};

/** How many times louder the recording has to be. */
export const getGain = audio => 10 ** ((TARGET - getLoudness(audio)) / 20);

/** For ffmpeg: rounds off the few moments that would be too loud, so nothing crackles. */
export const LIMITER = 'alimiter=limit=0.9:attack=5:release=50:level=false';

const run = promisify(execFile);
const RATE = 24000;
/** A smaller difference is not heard, and every change makes the Git repository bigger. */
const TOLERANCE = 1.5; // dB
const AT_ONCE = 6;

/** Makes finished recordings that are too loud or too quiet as loud as the others. Nothing is spoken again. `trials` is a folder outside public/voices. */
export const evenOut = async (files, trials, onProgress) => {
  const waiting = [...files];
  const changed = [];
  const work = async () => {
    for (let file = waiting.pop(); file; file = waiting.pop()) {
      onProgress(files.length - waiting.length);
      const input = ['-loglevel', 'error', '-threads', '1', '-i', file];
      const raw = ['-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'];
      const { stdout } = await run('ffmpeg', [...input, ...raw], { encoding: 'buffer', maxBuffer: 1e9 });
      const audio = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length & ~3)));
      const difference = getLoudness(audio) - TARGET;
      if (!(Math.abs(difference) > TOLERANCE)) continue;
      const filter = `volume=${getGain(audio).toFixed(4)},${LIMITER}`;
      // A higher quality than for a new recording, because this one is compressed for the second time
      const output = ['-ar', String(RATE), '-ac', '1', '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', '-f', 'ipod'];
      const trial = path.join(trials, `even ${path.basename(path.dirname(file))} ${path.basename(file)}`);
      await run('ffmpeg', ['-y', ...input, '-af', filter, ...output, trial]);
      fs.renameSync(trial, file);
      changed.push(file);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return changed;
};
