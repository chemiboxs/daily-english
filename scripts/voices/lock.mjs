import fs from 'node:fs';
import path from 'node:path';

/** A change takes much less than a second. An older lock was left behind by a run that was stopped. */
const LONGEST = 10_000;

const isLeftBehind = lock => {
  const { mtimeMs } = fs.statSync(lock, { throwIfNoEntry: false }) ?? {};
  return mtimeMs !== undefined && Date.now() - mtimeMs > LONGEST;
};

/** Several terminals can change the same file, so one waits while another reads and writes it. `change` must not be async. */
export const withLock = (file, change) => {
  const lock = `${file}.lock`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (;;) {
    try {
      fs.mkdirSync(lock);
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (isLeftBehind(lock)) fs.rmSync(lock, { recursive: true, force: true });
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
  try {
    return change();
  } finally {
    fs.rmSync(lock, { recursive: true, force: true });
  }
};
