// The recordings that a person has chosen or approved. The automatic check never replaces them. The list is in Git, so that this
// is true on every computer. Texts that are not published yet stay in preview/, which Git ignores.
import fs from 'node:fs';
import path from 'node:path';
import { findOwn } from '../withheld.mjs';
import { withLock } from './lock.mjs';
import { getTexts } from './texts.mjs';

const TRACKED = path.join(import.meta.dirname, 'approved.json');
const LOCAL = path.join(import.meta.dirname, 'preview/approved.json');

const read = file => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {});

/** Returns a function that says if a person has approved this text in this voice. */
export const readApproved = () => {
  const [tracked, local] = [read(TRACKED), read(LOCAL)];
  // The letters of the alphabet were chosen by ear
  return (voice, text) => /^[A-Z]$/.test(text) || [tracked, local].some(list => list[voice]?.includes(text));
};

/** Adds texts to the list, or removes rejected ones. */
export const changeApproved = async (voice, changes) => {
  if (changes.length === 0) return;
  const { names } = await findOwn();
  const withheld = new Set((await getTexts()).filter(({ name }) => names.has(name)).map(({ text }) => text));
  for (const [file, isLocal] of [[TRACKED, false], [LOCAL, true]]) {
    const own = changes.filter(({ text }) => withheld.has(text) === isLocal);
    if (own.length === 0) continue;
    withLock(file, () => {
      const list = read(file);
      const texts = new Set(list[voice]);
      own.forEach(({ text, isApproved }) => (isApproved ? texts.add(text) : texts.delete(text)));
      list[voice] = [...texts].sort();
      fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(list, null, 1)}\n`);
      fs.renameSync(`${file}.tmp`, file);
    });
  }
};
