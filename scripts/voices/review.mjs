// The list behind review.html, where a person listens and answers. Every recording has one status:
// review (the person's turn), claude (rejected, a better version is needed) or done. It is in preview/, which git ignores.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { withLock } from './lock.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const preview = path.join(import.meta.dirname, 'preview');
const file = path.join(preview, 'review.json');

export const getKey = (voice, text) => `${voice}: ${text}`;

export const readReview = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { order: [], items: {} });

/** Read again each time: another terminal may be repairing other words. The page never sees half a file. */
const changeReview = change =>
  withLock(file, () => {
    const review = readReview();
    change(review);
    const temporary = `${file}.${process.pid}`;
    fs.writeFileSync(temporary, JSON.stringify(review, null, 1));
    fs.renameSync(temporary, file);
  });

/** A copy, so that a rejected recording can still be heard after it was replaced. */
export const keepSound = (from, name) => {
  const kept = path.join('repair', `${name}.m4a`);
  fs.mkdirSync(path.join(preview, 'repair'), { recursive: true });
  fs.copyFileSync(from, path.join(preview, kept));
  return kept;
};

/** Where each text stands in the app: "Words", "Shadowing · Peter Pan". A word of its own list counts before one in a sentence. */
export const loadPlaces = async () => {
  const server = await createServer({
    root,
    cacheDir: path.join(preview, 'vite'),
    server: { middlewareMode: true, hmr: false, watch: null },
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { SECTIONS, getSectionGroups } = await server.ssrLoadModule('/src/sections.ts');
    const { splitWords } = await server.ssrLoadModule('/src/utils/lookup.ts');
    const collect = value =>
      typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(collect) : [];
    const [exact, words, order, sets] = [new Map(), new Map(), [], []];
    const add = (map, text, place) => map.has(text) || map.set(text, place);
    const lists = SECTIONS.flatMap(({ id, title }) =>
      getSectionGroups(id).flatMap(({ name, dictionaries }) => ({ id, place: id === 'shadowing' ? `${title} · ${name}` : title, dictionaries })),
    );
    for (const { id, place, dictionaries } of lists) {
      if (!order.includes(place)) order.push(place);
      for (const dictionary of dictionaries) {
        for (const item of dictionary.items) {
          const texts = collect(item).flatMap(text => [text, ...text.split(' / ')]);
          for (const text of texts) {
            add(exact, text, place);
            splitWords(text).forEach(word => word.isWord && add(words, word.text.toLowerCase().replace(/’/g, "'"), place));
          }
          if (['verbs', 'mixups', 'prepositions'].includes(id)) sets.push({ place, forms: new Set(texts) });
        }
      }
    }
    const getPlaceOf = text => {
      const parts = text.split(', ');
      // "meet, met, met" is not written in the lists
      const set = parts.length > 1 && !/[.!?]/.test(text) && sets.find(({ forms }) => parts.every(part => forms.has(part)));
      return exact.get(text) ?? (set ? set.place : undefined) ?? words.get(text.toLowerCase()) ?? 'Other';
    };
    return { getPlaceOf, order: [...order, 'Other'] };
  } finally {
    await server.close();
  }
};

/** Adds something to listen to: a recording of the app ("check") or new versions of a rejected one ("versions"). */
export const addRound = ({ voice, text, name, place, order, note, round }) =>
  changeReview(review => {
    const key = getKey(voice, text);
    const rounds = review.items[key]?.rounds ?? [];
    // Versions that nobody has answered are replaced by the new ones
    const answered = rounds.filter(({ answer }) => answer);
    if (round.kind === 'versions' && answered.length === 0 && round.now) {
      answered.push({ kind: 'check', sounds: [{ file: round.now }], answer: { choice: 'bad' } });
    }
    review.items[key] = { voice, text, name, place, note, status: 'review', changed: Date.now(), rounds: [...answered, round] };
    if (order) review.order = order;
  });

/** Saves the answer to the last round. "bad" for a finished recording opens it again. */
export const saveAnswer = (key, answer, sound) =>
  changeReview(({ items }) => {
    const item = items[key];
    if (item.status === 'done' && answer.choice === 'bad') item.rounds.push({ kind: 'check', sounds: [{ file: sound }] });
    item.rounds.at(-1).answer = answer;
    item.status = ['bad', 'none'].includes(answer.choice) ? 'claude' : 'done';
    item.changed = Date.now();
  });

const answersFile = path.join(preview, 'answers.json');

/** What the person answered on the page and nobody has used yet. vite.config.ts saves it while `npm run dev` runs. */
export const readAnswers = () => (fs.existsSync(answersFile) ? JSON.parse(fs.readFileSync(answersFile, 'utf8')) : {});

/** Only these: the person may be answering something else at the same time. */
export const removeAnswers = used => {
  const answers = readAnswers();
  for (const [id, value] of Object.entries(used)) {
    if (JSON.stringify(answers[id]) === JSON.stringify(value)) delete answers[id];
  }
  fs.writeFileSync(answersFile, JSON.stringify(answers, null, 1));
};
