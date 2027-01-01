// Makes several versions of a bad recording for review.html, where they are compared with the recording that is in use.
// A person chooses: the measurements and Whisper miss faults. All files are in preview/, which git ignores.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createJudge } from './judge.mjs';
import { joinRecordings } from './join.mjs';
import { LEADS, saveRecording } from './kokoro.mjs';
import { findFaults, getLength, readRecording, softenLast } from './quality.mjs';
import { addRound, getKey, keepSound, loadPlaces, readReview, saveAnswer } from './review.mjs';
import { saveTimes } from './times.mjs';

const SHOWN = 3;

const drawSounds = (file, picture) => {
  const filter = 'apad=whole_dur=1.6,showspectrumpic=s=360x110:legend=0:scale=log:stop=9000:drange=80';
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-lavfi', filter, '-frames:v', '1', picture]);
};

/**
 * "КИ-йіў | speed=0.85 | sounds=kˈɪjiw,": a label for the page, then the changes. `after` is the number of a sentence in LEADS,
 * `quiet` (dB) and `keep` (ms) change the last s, t or f, and `only` is the word of a set that is changed.
 */
const readTry = line => {
  const [label, ...changes] = line.split('|').map(part => part.trim());
  const values = Object.fromEntries(changes.map(change => [change.slice(0, change.indexOf('=')), change.slice(change.indexOf('=') + 1)]));
  const unknown = Object.keys(values).find(key => !['speed', 'after', 'quiet', 'keep', 'sounds', 'only'].includes(key));
  if (unknown !== undefined) throw new Error(`"${unknown}" in --try is not known`);
  if (!label || /^(speed|after|quiet|keep|sounds|only)=/.test(label)) throw new Error(`--try begins with a label: "slower | ${line}"`);
  const { sounds, only, ...rest } = values;
  const numbers = Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, value === '' ? NaN : Number(value)]));
  const wrong = Object.keys(numbers).find(key => !Number.isFinite(numbers[key]));
  if (wrong) throw new Error(`"${wrong}=${rest[wrong]}" in --try is not a number`);
  if (numbers.speed <= 0) throw new Error('"speed" in --try must be more than 0');
  if (numbers.after !== undefined && !LEADS[numbers.after - 1]) throw new Error(`"after" in --try is a number from 1 to ${LEADS.length}`);
  return { label, sounds, only, ...numbers };
};

/** `jobs` are texts of the app with `voice` (Kokoro's name), `folderName` and `file`, the recording in use. */
export const repair = async ({ jobs, texts, tries: lines, record, listen, preview, onProgress }) => {
  const tries = lines.map(line => ({ line, ...readTry(line) }));
  const files = path.join(preview, 'repair');
  const places = await loadPlaces();
  fs.mkdirSync(files, { recursive: true });
  const words = [...new Set(texts.filter(({ isWord, text }) => isWord && /^[a-z']+$/i.test(text)).map(({ text }) => text))];
  const judges = new Map();

  /** What is needed before the first word of a voice can be judged. */
  const prepare = async voice => {
    if (judges.has(voice)) return;
    const intro = (await record.speakAfter({ text: 'The word is', isWord: false }, voice, 0)).audio;
    judges.set(voice, await createJudge({ whisper: listen.whisper, intro, words, accent: voice[0] === 'a' ? 'en-us' : 'en' }));
  };

  const rate = async ({ file, text, isWord, voice, sounds, usual }) => {
    const isSingle = isWord && /^[a-z']+$/i.test(text);
    const audio = readRecording(file);
    const length = getLength(audio);
    const faults = Object.keys(findFaults(audio, sounds, length, 0.35));
    const heard = await listen(file, text, voice);
    const judged = isSingle ? await judges.get(voice)(audio, text) : {};
    // The finished recording is slower than the voice
    const share = length / (usual / 0.9);
    const size =
      (isSingle ? Math.max(0, 3 - judged.fit) * 3 + (heard ? 1.5 : 0) : heard ? 20 : 0) +
      faults.length * 4 +
      Math.abs(Math.log(share)) * 8;
    return { heard, faults, length, size, ...judged, isGood: faults.length === 0 && (isSingle ? judged.fit > 1.5 : !heard) };
  };

  /**
   * "give, gave, given": every word is said after the same sentence, so that voice, speed and loudness match. Joined from
   * recordings that were made in different ways, they sound like different people.
   */
  const makeSet = async ({ parts, voice, key }) => {
    const texts = [...new Set(parts)];
    const versions = [];
    for (const [j, from] of LEADS.entries()) {
      if (versions.filter(({ isGood }) => isGood).length >= SHOWN) break;
      const made = new Map();
      for (const text of texts) {
        const file = path.join(files, `${key}-part${j}-${made.size}.m4a`);
        const { audio, sounds, length: usual } = await record.speakAfter({ text, isWord: true }, voice, j);
        await saveRecording(audio, file);
        made.set(text, { file, ...(await rate({ file, text, isWord: true, voice, sounds, usual })) });
      }
      const all = [...made.values()];
      const file = path.join(files, `${key}-try${j}.m4a`);
      joinRecordings(parts.map(text => made.get(text).file), file);
      const doubts = [...made].filter(([, { isGood }]) => !isGood).map(([text, { faults }]) => `${text}: ${faults.join(', ') || 'unclear'}`);
      versions.push({ from, file, faults: doubts, size: Math.max(...all.map(({ size }) => size)), isGood: doubts.length === 0 });
      all.forEach(({ file }) => fs.rmSync(file));
    }
    return versions;
  };

  const makeVersions = async ({ text, isWord, words, voice, key }) => {
    const alone = await record.speakAfter({ text, isWord, words }, voice);
    const { sounds, length: usual } = alone;
    const versions = [];
    const add = async (from, { audio, times }) => {
      const file = path.join(files, `${key}-try${versions.length}.m4a`);
      await saveRecording(audio, file);
      versions.push({ from, file, times, ...(await rate({ file, text, isWord, voice, sounds, usual })) });
    };
    for (const [j, from] of LEADS.entries()) {
      if (versions.filter(({ isGood }) => isGood).length > SHOWN) break;
      await add(from, await record.speakAfter({ text, isWord, words }, voice, j));
    }
    await add('alone', alone);
    return versions;
  };

  /** One version for each --try, in this order. */
  const makeTries = async ({ text, isWord, words, parts, voice, key }) => {
    const versions = [];
    for (const [j, { line, label, after, only, sounds: own, speed, quiet, keep }] of tries.entries()) {
      const make = async (job, file) => {
        const isChanged = !only || only === job.text;
        const made = await record.speakAfter(job, voice, after && after - 1, isChanged ? { sounds: own, speed } : {});
        const isSofter = isChanged && (quiet || keep);
        await saveRecording(isSofter ? softenLast(made.audio, { quiet, keep }) : made.audio, file);
        return { ...made, ...(await rate({ file, ...job, voice, sounds: made.sounds, usual: made.length })) };
      };
      const file = path.join(files, `${key}-try${j}.m4a`);
      if (!parts) {
        versions.push({ label, from: line, file, ...(await make({ text, isWord, words }, file)), size: j });
        continue;
      }
      const made = new Map();
      for (const part of new Set(parts)) {
        const partFile = path.join(files, `${key}-part${j}-${made.size}.m4a`);
        made.set(part, { file: partFile, ...(await make({ text: part, isWord: true }, partFile)) });
      }
      joinRecordings(parts.map(part => made.get(part).file), file);
      const faults = [...made].filter(([, { isGood }]) => !isGood).map(([part, found]) => `${part}: ${found.faults.join(', ') || 'unclear'}`);
      versions.push({ label, from: line, file, faults, size: j, isGood: faults.length === 0 });
      made.forEach(({ file: partFile }) => fs.rmSync(partFile));
    }
    return versions;
  };

  const textOf = new Map(texts.map(({ name, text }) => [name, text]));
  for (const [i, job] of jobs.entries()) {
    const { text, isWord, words, voice, folderName, name } = job;
    onProgress(i, text);
    await prepare(voice);
    const key = `${folderName}-${name}`;
    const parts = job.parts?.map(part => textOf.get(part));
    const versions = tries.length
      ? await makeTries({ text, isWord, words, parts, voice, key })
      : parts
        ? await makeSet({ parts, voice, key })
        : await makeVersions({ text, isWord, words, voice, key });

    versions.sort((a, b) => a.size - b.size);
    const count = tries.length || SHOWN;
    versions.slice(count).forEach(({ file }) => fs.rmSync(file));
    const stamp = Date.now();
    const shown = versions.slice(0, count).map(({ file, label, from, heard, faults, fit, rival, isGood, times }, j) => {
      const fileName = `${key}-${stamp}-${j + 1}`;
      fs.renameSync(file, path.join(files, `${fileName}.m4a`));
      drawSounds(path.join(files, `${fileName}.m4a`), path.join(files, `${fileName}.png`));
      const doubts = [heard && `heard as "${heard}"`, fit <= 1.5 && `may sound like "${rival}"`, ...faults].filter(Boolean);
      return { file: `repair/${fileName}.m4a`, label, from, doubts, isGood, times };
    });
    const now = fs.existsSync(job.file) ? keepSound(job.file, `${key}-${stamp}-now`) : undefined;
    const round = { kind: 'versions', sounds: shown, now };
    addRound({ voice: folderName, text, name, place: places.getPlaceOf(text), order: places.order, round });
    console.log(`${folderName}: ${text}`);
    shown.forEach(({ from, doubts, isGood }, j) => {
      console.log(`  ${j + 1} ${isGood ? '✓' : '?'} ${from}${doubts.length ? ` | ${doubts.join(', ')}` : ''}`);
    });
  }
};

/** Puts chosen versions into the voice: "hop=2". The earlier recording is kept in preview/replaced. */
export const useVersions = ({ choices, voice, folder, preview }) => {
  const { items } = readReview();
  // All of them are looked up first: a mistake in the last one must not leave half of them in the app
  const found = choices.map(choice => {
    const at = choice.lastIndexOf('=');
    const key = getKey(voice, choice.slice(0, at));
    const number = choice.slice(at + 1);
    const { name, text, rounds } = items[key] ?? {};
    const round = rounds?.at(-1);
    const version = round?.kind === 'versions' ? round.sounds[Number(number) - 1] : undefined;
    if (at < 0 || !version) throw new Error(`No version "${choice}" for ${voice}. Example: --use "hop=2"`);
    if (!fs.existsSync(path.join(preview, version.file))) throw new Error(`The file of "${choice}" is gone: preview/${version.file}`);
    return { key, number, name, text, version };
  });
  return found.map(({ key, number, name, text, version }) => {
    const file = path.join(folder, voice, `${name}.m4a`);
    const kept = path.join(preview, 'replaced', voice);
    fs.mkdirSync(kept, { recursive: true });
    if (fs.existsSync(file)) fs.copyFileSync(file, path.join(kept, `${name}-${Date.now()}.m4a`));
    fs.copyFileSync(path.join(preview, version.file), file);
    // The app highlights the words of Shadowing with these
    if (version.times) saveTimes(voice, name, version.times);
    saveAnswer(key, { choice: number });
    console.log(`${voice}: ${text} is now version ${number}`);
    return name;
  });
};
