import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getGain } from './loudness.mjs';
import { RATE, readRecording } from './quality.mjs';

/** Silence between two forms, in seconds. The recordings have about 0.2 s of their own. */
const PAUSE = 0.35;

/** Puts finished recordings one after another: "meet", "met", "met". */
export const joinRecordings = (files, file) => {
  const inputs = files.flatMap(part => ['-i', part]);
  // A difference in loudness is heard most when the words stand next to each other
  const padded = files.map((part, i) => {
    const pause = i < files.length - 1 ? `,apad=pad_dur=${PAUSE}` : '';
    return `[${i}]volume=${getGain(readRecording(part)).toFixed(4)}${pause}[p${i}]`;
  });
  const filter = `${padded.join(';')};${files.map((_, i) => `[p${i}]`).join('')}concat=n=${files.length}:v=0:a=1`;
  const output = ['-ar', String(RATE), '-ac', '1', '-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', '-f', 'ipod'];
  // Not next to the finished file: a build copies public/voices, and stops if a file disappears meanwhile
  const trials = path.join(import.meta.dirname, 'preview', 'trials');
  fs.mkdirSync(trials, { recursive: true });
  const trial = path.join(trials, `joined ${path.basename(path.dirname(file))} ${path.basename(file)}`);
  const { status, stderr } = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, ...output, trial]);
  if (status !== 0) throw new Error(`ffmpeg: ${stderr}`);
  fs.renameSync(trial, file);
};
