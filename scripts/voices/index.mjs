// Records the texts of the app. All commands are explained in VOICE-RECORDINGS.md.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import './threads.mjs';
import { changeApproved, readApproved } from './approved.mjs';
import { joinRecordings } from './join.mjs';
import { checkFfmpeg, checkModels } from './models.mjs';
import { hasWord } from './pronunciation.mjs';
import { getTexts } from './texts.mjs';
import { findOwn, hideFromGit } from '../withheld.mjs';
import { removeOldTimes, saveTimes } from './times.mjs';
import { VOICES } from './voices.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const folder = path.join(root, 'public/voices');
const preview = path.join(import.meta.dirname, 'preview');

const { values: options } = parseArgs({
  options: {
    check: { type: 'boolean' },
    show: { type: 'boolean' },
    say: { type: 'string' },
    again: { type: 'string', multiple: true },
    listen: { type: 'boolean' },
    only: { type: 'string' },
    list: { type: 'string' },
    level: { type: 'string', multiple: true },
    tile: { type: 'string', multiple: true },
    without: { type: 'string', multiple: true },
    part: { type: 'string' },
    'remove-old': { type: 'boolean' },
    voice: { type: 'string' },
    repair: { type: 'string', multiple: true },
    try: { type: 'string', multiple: true },
    use: { type: 'string', multiple: true },
    review: { type: 'string', multiple: true },
    note: { type: 'string' },
    answers: { type: 'boolean' },
    even: { type: 'boolean' },
    fix: { type: 'boolean' },
    audit: { type: 'boolean' },
  },
});
/** "--level a1,c1" is the same as "--level a1 --level c1". */
const FILTERS = ['level', 'tile', 'without'];
for (const name of FILTERS) options[name] = options[name]?.flatMap(value => value.split(',')).map(value => value.trim());
/** What each command does is different work, so only one is given. Without one, everything that is missing is recorded. */
const COMMANDS = ['check', 'remove-old', 'again', 'listen', 'say', 'repair', 'use', 'review', 'answers', 'even', 'audit', 'fix'];
const WITH_LISTS = ['record', 'check', 'again', 'listen', 'audit', 'fix'];
/** These change a command and do nothing alone. "record" is the run without a command. */
const BELONGS = {
  show: ['check'],
  only: ['listen'],
  try: ['repair'],
  note: ['review'],
  list: WITH_LISTS,
  level: WITH_LISTS,
  tile: WITH_LISTS,
  without: WITH_LISTS,
  part: ['record', 'again', 'listen', 'audit', 'fix'],
};
const findMistake = () => {
  const given = COMMANDS.filter(name => options[name] !== undefined);
  // "--check --again" shows what would be recorded again, and "--audit --fix" is the same as "--fix"
  const isPair = ['check again', 'audit fix'].includes(given.join(' '));
  if (given.length > 1 && !isPair) return `Use these one after another: ${given.map(name => `--${name}`).join(', ')}`;
  const wrong = Object.keys(BELONGS).find(name => options[name] !== undefined && !BELONGS[name].includes(given[0] ?? 'record'));
  return wrong && `--${wrong} belongs to ${BELONGS[wrong].map(name => (name === 'record' ? 'a run without a command' : `--${name}`)).join(', ')}`;
};
const mistake = findMistake();
if (mistake) {
  console.error(mistake);
  process.exit(1);
}
if (options.voice && !VOICES[options.voice]) {
  console.error(`No voice "${options.voice}". Choose one of: ${Object.keys(VOICES).join(', ')}`);
  process.exit(1);
}
/** A voice without recordings takes many hours, so it is only started with --voice. */
const hasRecordings = name => fs.existsSync(path.join(folder, name));
const voices = Object.entries(VOICES).filter(([name]) => (options.voice ? name === options.voice : hasRecordings(name)));

/** "--level a1,c1 --without shadowing", or nothing if the command is for the whole app. */
const chosen = ['list', ...FILTERS].filter(name => options[name]).map(name => `--${name} ${[options[name]].flat().join(',')}`).join(' ');
/** The recordings that the command is for, each with the chosen list in which it stands first, or nothing if it is for all. */
const getWanted = async () => (chosen ? new Map((await getTexts(options)).map(({ name, source }) => [name, source])) : undefined);

const showProgress = (name, done, total, failed, now) => {
  const filled = Math.floor((done / total) * 30);
  const bar = '█'.repeat(filled) + '░'.repeat(30 - filled);
  const percent = Math.floor((done / total) * 100);
  console.log(`${name} [${bar}] ${done}/${total} (${percent}%) | ✗ ${failed} failed | now: ${now}`);
};

const listFiles = name => {
  const directory = path.join(folder, name);
  return fs.existsSync(directory) ? fs.readdirSync(directory).filter(file => file.endsWith('.m4a')) : [];
};

const loadTools = async () => {
  const { loadModel } = await import('./kokoro.mjs');
  const { loadListener } = await import('./listen.mjs');
  const { loadSoundCheck } = await import('./sounds.mjs');
  checkFfmpeg();
  const tools = { record: await loadModel(), listen: await loadListener(), checkSounds: await loadSoundCheck() };
  checkModels();
  return tools;
};

/** Without the recognisers, which need much memory. */
const loadSoundTools = async () => {
  const { loadModel } = await import('./kokoro.mjs');
  const { loadSoundCheck } = await import('./sounds.mjs');
  checkFfmpeg();
  const tools = { record: await loadModel(), checkSounds: await loadSoundCheck() };
  checkModels();
  return tools;
};

/** A text with a fault is recorded again with other settings, this many times at most. */
const ATTEMPTS = 6;

/**
 * Everything that the computer finds in one recording, and one number for it: 0 is good. `faults` are those that the recorder measured.
 * The listeners are slow, so they are not asked if the sounds alone are already worse than `limit`.
 */
const judge = async ({ listen, checkSounds, file, job, sounds, faults = [], limit = Infinity }) => {
  const { findSoundFaults } = await import('./sounds.mjs');
  const lost = findSoundFaults(await checkSounds(file, sounds), job.text);
  const lostSize = lost.reduce((sum, { size }) => sum + 8 + Math.min(size, 12), 0);
  if (lostSize >= limit) return { sounds, faults, lost, lostSize, size: Infinity };
  const heard = await listen(file, job.text, job.voice);
  const heardAgain = await listen.listenAgain(file, job.text, job.isWord, job.voice);
  // One listener alone is often wrong; both together are nearly always right. A lost sound is a fact: it outweighs a doubt
  const doubt = faults.length * 2 + (heard ? 3 : 0) + (heardAgain ? 2 : 0) + (heard && heardAgain ? 10 : 0);
  return { sounds, faults, lost, heard, heardAgain, lostSize, size: doubt + lostSize };
};

/** Records the text until nothing is wrong, and keeps the best attempt. Returns what is still wrong. */
const recordAndListen = async ({ record, listen, checkSounds, job, file }) => {
  const { stressLost } = await import('./sounds.mjs');
  // Not in public/voices: a build copies that folder, and stops if a file disappears meanwhile
  const trials = path.join(preview, 'trials');
  fs.mkdirSync(trials, { recursive: true });
  const trial = path.join(trials, `${path.basename(path.dirname(file))} ${path.basename(file)}`);
  let best;
  let change = {};
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { sounds, faults, times } = await record({ ...job, ...change, attempt }, job.voice, trial);
    const result = { times, ...(await judge({ listen, checkSounds, file: trial, job, sounds, faults, limit: best?.size })) };
    if (!best || result.size < best.size) {
      best = result;
      fs.renameSync(trial, file);
    }
    if (best.size === 0) break;
    // A doubt of the listeners alone is often a false alarm: four attempts are enough
    if (best.lost.length === 0 && attempt >= 3) break;
    change = {
      sounds: stressLost(sounds, result.lost) ?? change.sounds,
      keepEnd: change.keepEnd || result.lost.some(({ kind }) => /^end/.test(kind)),
    };
  }
  fs.rmSync(trial, { force: true });
  return best;
};

const describe = ({ faults, lost, heard, heardAgain }) =>
  [lost?.length > 0 && lost.map(({ kind }) => kind).join(', '), heard && `heard as "${heard}"`, heardAgain && `TinyASR: "${heardAgain}"`, faults?.length > 0 && faults.join(', ')].filter(Boolean).join(' | ');

const say = async text => {
  const tools = await loadTools();
  fs.mkdirSync(preview, { recursive: true });
  for (const [name, voice] of voices) {
    const file = path.join(preview, `${name}.m4a`);
    const job = { text, isWord: !/[.!?]["']?$/.test(text), voice };
    const result = await recordAndListen({ ...tools, job, file });
    const problem = describe(result);
    console.log(`${name}: ${result.sounds}${problem ? ` | check: ${problem}` : ''}\n  ${path.relative(root, file)}`);
  }
};

/** "2/4" is the second of four parts, for work in four terminals at once. */
const getPart = jobs => {
  if (!options.part) return jobs;
  const [part, parts] = options.part.split('/').map(Number);
  if (!(part >= 1 && part <= parts)) throw new Error('Write the part like this: --part 1/4');
  return jobs.filter((_, i) => i % parts === part - 1);
};

/**
 * Listens to finished recordings and changes nothing. TinyASR is about eight times faster than Whisper with sentences, so
 * it hears everything, and Whisper only what TinyASR doubts.
 */
const listenToAll = async () => {
  const { loadListener } = await import('./listen.mjs');
  const { hissesAtEnd, readRecording, startsAtOnce } = await import('./quality.mjs');
  checkFfmpeg();
  const listen = await loadListener();
  checkModels();
  const texts = (await getTexts(options)).filter(({ text }) => !options.only || hasWord(text, options.only));
  const all = voices.flatMap(([name, voice]) => {
    const files = new Set(listFiles(name));
    return texts.filter(text => files.has(`${text.name}.m4a`)).map(text => ({ ...text, folderName: name, voice }));
  });
  const jobs = getPart(all);
  const [both, abrupt, hissing, one] = [[], [], [], []];
  let shownAt = Date.now();
  for (const [i, job] of jobs.entries()) {
    if (Date.now() - shownAt > 10_000) {
      showProgress(job.folderName, i, jobs.length, 0, job.text);
      shownAt = Date.now();
    }
    const file = path.join(folder, job.folderName, `${job.name}.m4a`);
    // TinyASR does not understand the sets: "meet, met, met"
    const heardAgain = job.parts ? undefined : await listen.listenAgain(file, job.text, job.isWord, job.voice);
    const heard = heardAgain || job.parts ? await listen(file, job.text, job.voice) : undefined;
    const line = `${job.folderName}: ${job.text} | ${describe({ heard, heardAgain })}`;
    if (heard && (heardAgain || job.parts)) both.push(line);
    else if (startsAtOnce(readRecording(file), job.text)) abrupt.push(`${job.folderName}: ${job.text}`);
    else if (hissesAtEnd(readRecording(file), job.text)) hissing.push(`${job.folderName}: ${job.text}`);
    else if (heardAgain) one.push(line);
  }
  const show = (title, lines) => {
    console.log(`${title}: ${lines.length}`);
    lines.forEach(line => console.log(`  ${line}`));
  };
  console.log(`${jobs.length} recordings`);
  show('Only TinyASR doubts, mostly false alarms', one);
  show('The first sound may be cut, listen to these', abrupt);
  show('A hiss at the end, listen to these', hissing);
  show('Probably wrong, listen to these first', both);
};

const REVIEW_PAGE = 'Start "npm run dev", then listen: http://localhost:3000/scripts/voices/review.html';

const findText = (texts, text) => {
  const found = texts.find(entry => entry.text === text) ?? texts.find(entry => entry.text === text.toLowerCase());
  if (!found) throw new Error(`"${text}" is not a text of the app. Write it exactly as in the app: "give, gave, given"`);
  return found;
};

/** Puts recordings of the app on the review page: a person says if they are good. */
const askAbout = async () => {
  const { addRound, keepSound, loadPlaces } = await import('./review.mjs');
  const texts = await getTexts();
  const wanted = options.review.map(text => findText(texts, text));
  const { getPlaceOf, order } = await loadPlaces();
  for (const [voice] of voices) {
    for (const { text, name } of wanted) {
      const sound = keepSound(path.join(folder, voice, `${name}.m4a`), `${voice}-${name}-${Date.now()}-now`);
      addRound({ voice, text, name, place: getPlaceOf(text), order, note: options.note, round: { kind: 'check', sounds: [{ file: sound }] } });
      console.log(`${voice}: ${text}`);
    }
  }
  console.log(REVIEW_PAGE);
};

/** Makes versions of bad recordings and changes nothing: a person chooses on the review page. */
const repairTexts = async () => {
  const texts = await getTexts();
  const wanted = options.repair.map(text => findText(texts, text));
  if (options.try && wanted.length > 1) throw new Error('--try is for one text');
  const jobs = voices.flatMap(([name, voice]) =>
    wanted.map(text => ({ ...text, folderName: name, voice, file: path.join(folder, name, `${text.name}.m4a`) })),
  );
  const { repair } = await import('./repair.mjs');
  const onProgress = (done, text) => showProgress('repair', done, jobs.length, 0, text);
  await repair({ jobs, texts, tries: options.try ?? [], ...(await loadTools()), preview, onProgress });
  console.log(REVIEW_PAGE);
};

const install = async (voice, choices) => {
  const { useVersions } = await import('./repair.mjs');
  const changed = new Set(useVersions({ choices, voice, folder, preview }));
  await changeApproved(voice, choices.map(choice => ({ text: choice.slice(0, choice.lastIndexOf('=')), isApproved: true })));
  const isApproved = readApproved();
  // "meet, met, met" is joined from the single words
  const getFile = name => path.join(folder, voice, `${name}.m4a`);
  for (const { text, name, parts } of await getTexts()) {
    // A set that was chosen itself stays as it is
    if (changed.has(name) || !parts?.some(part => changed.has(part))) continue;
    if (isApproved(voice, text)) {
      console.log(`  not joined again, a person has approved it: ${text}`);
      continue;
    }
    joinRecordings(parts.map(getFile), getFile(name));
    console.log(`  joined again: ${text}`);
  }
};

const useChosen = async () => {
  if (voices.length !== 1) throw new Error('Which voice? Add --voice heart or --voice emma');
  await install(voices[0][0], options.use);
};

/** Uses the answers of the review page: installs chosen versions and lists what has to be repaired. */
const takeAnswers = async () => {
  const { getKey, keepSound, readAnswers, readReview, removeAnswers, saveAnswer } = await import('./review.mjs');
  const { items } = readReview();
  const answers = readAnswers();
  const [chosen, rejected, judged] = [new Map(), [], []];
  let approved = 0;
  for (const { voice, text, round, choice, reasons, comment } of Object.values(answers)) {
    const key = getKey(voice, text);
    const line = [key, reasons.join(', '), comment].filter(Boolean).join(' | ');
    const item = items[key];
    const isAgain = item?.status === 'done' && choice === 'bad';
    const isVersion = /^\d+$/.test(choice);
    const isOpen = item?.rounds.length === round && (item.status === 'review' || isAgain);
    if (!isOpen || (isVersion && !item.rounds.at(-1).sounds[choice - 1])) {
      console.log(`  skipped, an earlier round: ${line} = ${choice}`);
      continue;
    }
    if (isVersion) {
      chosen.set(voice, [...(chosen.get(voice) ?? []), `${text}=${choice}`]);
      continue;
    }
    const file = path.join(folder, voice, `${item.name}.m4a`);
    saveAnswer(key, { choice, reasons, comment }, isAgain ? keepSound(file, `${voice}-${item.name}-${Date.now()}-now`) : undefined);
    const isBad = choice === 'bad' || choice === 'none';
    judged.push({ voice, text, isApproved: !isBad });
    if (isBad) rejected.push(line);
    else approved++;
  }
  for (const voice of Object.keys(VOICES)) await changeApproved(voice, judged.filter(change => change.voice === voice));
  for (const [voice, choices] of chosen) await install(voice, choices);
  removeAnswers(answers);
  console.log(`${approved} approved, ${[...chosen.values()].flat().length} chosen versions are in the app, ${rejected.length} to repair:`);
  rejected.forEach(line => console.log(`  ${line}`));
};

/** Saves all missing texts as a page to read, grouped by the list in which each stands first. */
const showMissing = missing => {
  const groups = Map.groupBy(missing, ({ source }) => source);
  const lines = [...groups].flatMap(([source, texts]) => [
    `## ${source} (${texts.length})`,
    '',
    ...texts.filter(({ isWord }) => !isWord).map(({ text, voices }) => `- ${text}${voices}`),
    '',
    texts.filter(({ isWord }) => isWord).map(({ text, voices }) => `${text}${voices}`).join(' · '),
    '',
  ]);
  const file = path.join(preview, 'missing.md');
  fs.mkdirSync(preview, { recursive: true });
  fs.writeFileSync(file, [`# Texts without a recording (${missing.length})`, '', ...lines].join('\n'));
  console.log(`All ${missing.length} missing texts: ${path.relative(root, file)}`);
};

const update = async () => {
  const texts = await getTexts();
  const names = new Set(texts.map(({ name }) => `${name}.m4a`));
  if (names.size !== texts.length) throw new Error('Two texts have the same file name');

  const again = options.again ?? [];
  const wanted = await getWanted();
  const isWanted = ({ name }) => !wanted || wanted.has(name);
  const isAgain = text => isWanted(text) && again.some(word => hasWord(text.text, word));
  for (const word of again) {
    if (!texts.some(text => isWanted(text) && hasWord(text.text, word))) throw new Error(`No text of ${chosen || 'the app'} contains "${word}"`);
  }
  const isApproved = readApproved();
  /** A set that a person has approved is joined again only if it is named itself. */
  const isKept = (voice, { text, parts }) => parts && !again.includes(text) && isApproved(voice, text);
  const jobs = [];
  /** Text -> the voices without it. */
  const without = new Map();
  let old = 0;
  for (const [name, voice] of voices) {
    const files = new Set(listFiles(name));
    const missing = texts.filter(text => !files.has(`${text.name}.m4a`) && isWanted(text));
    missing.forEach(text => without.set(text, [...(without.get(text) ?? []), name]));
    const named = texts.filter(text => files.has(`${text.name}.m4a`) && isAgain(text));
    const repeated = named.filter(text => !isKept(name, text));
    const unused = [...files].filter(file => !names.has(file));
    const counts = `${texts.filter(isWanted).length} texts${chosen && ` with ${chosen}`}, ${missing.length} not recorded, ${repeated.length} to record again`;
    console.log(`${name}: ${counts}, ${unused.length} old recordings`);
    if (missing.length <= 20) missing.forEach(({ text }) => console.log(`  not recorded: ${text}`));
    repeated.forEach(({ text }) => console.log(`  again: ${text}`));
    named.filter(text => isKept(name, text)).forEach(({ text }) => console.log(`  not joined again, a person has approved it: ${text}`));
    jobs.push(...[...missing, ...repeated].map(text => ({ ...text, folderName: name, voice })));
    if (options['remove-old']) {
      unused.forEach(file => fs.rmSync(path.join(folder, name, file)));
      removeOldTimes(name, new Set(texts.filter(({ words }) => words).map(text => text.name)));
      console.log(`  removed ${unused.length} old recordings`);
    } else old += unused.length;
  }
  if (old > 0) console.log('Old recordings are not used any more. To delete them: npm run voices -- --remove-old');
  if (options.show) {
    showMissing([...without].map(([text, names]) => ({ ...text, source: wanted?.get(text.name) ?? text.source, voices: names.length < voices.length ? ` (only ${names.join(', ')})` : '' })));
  }
  if (options.check) process.exitCode = jobs.length > 0 ? 1 : 0;
  if (options.check) return;
  // Also when nothing is missing: a text may have been moved out of src/withheld
  const { names: withheld } = await findOwn();
  hideFromGit(withheld);
  if (options['remove-old'] || jobs.length === 0) return;

  // The parts of a joined recording come first
  jobs.sort((a, b) => Boolean(a.parts) - Boolean(b.parts));
  jobs.splice(0, jobs.length, ...getPart(jobs));
  const tools = jobs.some(job => !job.parts) ? await loadTools() : {};
  const failures = [];
  const doubtful = [];
  let shownAt = 0;
  for (const [i, job] of jobs.entries()) {
    if (Date.now() - shownAt > 10_000) {
      showProgress(job.folderName, i, jobs.length, failures.length, job.text);
      shownAt = Date.now();
    }
    const directory = path.join(folder, job.folderName);
    fs.mkdirSync(directory, { recursive: true });
    const file = path.join(directory, `${job.name}.m4a`);
    try {
      if (job.parts) {
        joinRecordings(job.parts.map(name => path.join(directory, `${name}.m4a`)), file);
        continue;
      }
      const result = await recordAndListen({ ...tools, job, file });
      if (result.times) saveTimes(job.folderName, job.name, result.times, withheld.has(job.name));
      const problem = describe(result);
      if (problem) doubtful.push(`${job.folderName}: ${job.text} | ${problem}`);
    } catch (error) {
      failures.push(`${job.folderName}: ${job.text} (${error.message})`);
    }
  }
  showProgress('done', jobs.length, jobs.length, failures.length, '-');
  failures.forEach(failure => console.error(`  failed: ${failure}`));
  if (doubtful.length > 0) console.log(`Please listen to these ${doubtful.length}:`);
  doubtful.forEach(line => console.log(`  ${line}`));
  process.exitCode = failures.length > 0 ? 1 : 0;
};

/** What the sound check returned for every recording, one line each. The limits can change without listening again. */
const CHECKED = path.join(preview, 'checked.jsonl');
const getStamp = file => {
  const { mtimeMs, size } = fs.statSync(file);
  return `${Math.round(mtimeMs)} ${size}`;
};
const readChecked = () =>
  new Map((fs.existsSync(CHECKED) ? fs.readFileSync(CHECKED, 'utf8').split('\n') : []).filter(Boolean).map(line => {
    const entry = JSON.parse(line);
    return [entry.key, entry];
  }));

/**
 * --audit listens to every recording that is new or changed, and lists those with a lost word, a cut end or a sound too much.
 * --fix records what the audit found again, and uses the new one only if it is better. The earlier one is kept in preview/repaired.
 * A recording that a person has approved stays.
 */
const audit = async () => {
  const { findSoundFaults } = await import('./sounds.mjs');
  const { getKey, readReview } = await import('./review.mjs');
  const { items } = readReview();
  const isChosen = readApproved();
  // What a person is judging now is also left alone, unless it was rejected
  const isApproved = (voice, { text }) => isChosen(voice, text) || items[getKey(voice, text)]?.status === 'review';
  const all = await getTexts();
  const wanted = await getWanted();
  const jobs = getPart(
    voices.flatMap(([name, voice]) => {
      const files = new Set(listFiles(name));
      return all
        .filter(text => !text.parts && files.has(`${text.name}.m4a`) && (!wanted || wanted.has(text.name)) && !isApproved(name, text))
        .map(text => ({ ...text, folderName: name, voice, key: `${name}/${text.name}`, file: path.join(folder, name, `${text.name}.m4a`) }));
    }),
  );
  const checked = readChecked();
  const isKnown = ({ key, file, isWord }) => {
    const entry = checked.get(key);
    // The length of the first "I" is measured since 30 December 2026
    const isComplete = isWord || entry?.result.parts[0]?.sound !== 'aɪ' || entry.result.firstLength !== undefined;
    return entry?.stamp === getStamp(file) && isComplete;
  };
  const isComplete = jobs.every(isKnown);
  const tools = options.fix ? await loadTools() : isComplete ? {} : await loadSoundTools();
  let shownAt = 0;
  const show = (name, done, total, text) => {
    if (Date.now() - shownAt < 10_000) return;
    showProgress(name, done, total, 0, text);
    shownAt = Date.now();
  };
  const remember = (job, sounds, result, isTried) => {
    const entry = { key: job.key, stamp: getStamp(job.file), sounds, result, isTried };
    checked.set(job.key, entry);
    fs.appendFileSync(CHECKED, `${JSON.stringify(entry)}\n`);
  };
  const wrong = [];
  for (const [i, job] of jobs.entries()) {
    if (!isKnown(job)) {
      if (options.fix) continue;
      show('check', i, jobs.length, job.text);
      const sounds = await tools.record.getSoundsOf(job, job.voice);
      remember(job, sounds, await tools.checkSounds(job.file, sounds));
    }
    const lost = findSoundFaults(checked.get(job.key).result, job.text);
    if (lost.length > 0) wrong.push({ job, lost });
  }
  console.log(`${jobs.filter(isKnown).length} of ${jobs.length} recordings checked, ${wrong.length} with a fault`);
  const open = wrong.filter(({ job }) => !checked.get(job.key).isTried);
  if (open.length < wrong.length) console.log(`${wrong.length - open.length} of them were tried before, and no attempt was better: --fix leaves them as they are`);
  if (!options.fix) {
    wrong.forEach(({ job, lost }) => console.log(`  ${job.folderName}: ${job.text} | ${describe({ lost })}`));
    return;
  }
  const [fixed, left] = [new Map(), []];
  for (const [i, { job, lost }] of open.entries()) {
    show('fix', i, open.length, job.text);
    const file = path.join(preview, 'trials', `new ${job.folderName} ${job.name}.m4a`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const { sounds, result } = checked.get(job.key);
    const now = await judge({ ...tools, file: job.file, job, sounds });
    const next = await recordAndListen({ ...tools, job, file });
    const line = `${job.folderName}: ${job.text} | ${describe({ lost })}`;
    // The new one must have less of what was wrong, and Whisper must not hear another word if it understood the earlier one
    const isMisheard = Boolean(next.heard && !now.heard);
    if (next.lostSize < now.lostSize / 2 && next.size < now.size && !isMisheard) {
      const kept = path.join(preview, 'repaired', job.folderName);
      fs.mkdirSync(kept, { recursive: true });
      fs.copyFileSync(job.file, path.join(kept, `${job.name}-${Date.now()}.m4a`));
      fs.renameSync(file, job.file);
      if (next.times) saveTimes(job.folderName, job.name, next.times);
      remember(job, next.sounds, await tools.checkSounds(job.file, next.sounds), true);
      fixed.set(job.key, `${line} -> ${describe(next) || 'good'}`);
    } else {
      fs.rmSync(file, { force: true });
      remember(job, sounds, result, true);
      left.push(line);
    }
  }
  for (const [name] of voices) {
    for (const { text, name: set, parts } of all) {
      if (!parts?.some(part => fixed.has(`${name}/${part}`)) || isApproved(name, { text })) continue;
      joinRecordings(parts.map(part => path.join(folder, name, `${part}.m4a`)), path.join(folder, name, `${set}.m4a`));
      console.log(`  joined again: ${name}: ${text}`);
    }
  }
  console.log(`${fixed.size} replaced:`);
  fixed.forEach(line => console.log(`  ${line}`));
  console.log(`${left.length} stay as they are, no attempt was better:`);
  left.forEach(line => console.log(`  ${line}`));
};

const even = async () => {
  const { evenOut } = await import('./loudness.mjs');
  const trials = path.join(preview, 'trials');
  fs.mkdirSync(trials, { recursive: true });
  for (const [name] of voices) {
    const files = listFiles(name).map(file => path.join(folder, name, file));
    let shownAt = 0;
    const changed = await evenOut(files, trials, done => {
      if (Date.now() - shownAt < 10_000) return;
      showProgress(name, done, files.length, 0, 'loudness');
      shownAt = Date.now();
    });
    console.log(`${name}: ${changed.length} of ${files.length} recordings made louder or quieter`);
  }
};

const run = async () => {
  if (options.even) return even();
  if (options.audit || options.fix) return audit();
  if (options.say) return say(options.say);
  if (options.repair) return repairTexts();
  if (options.use) return useChosen();
  if (options.review) return askAbout();
  if (options.answers) return takeAnswers();
  return options.listen ? listenToAll() : update();
};
await run().catch(error => {
  // Without this, Node prints a whole library before the message
  console.error(error.message);
  process.exitCode = 1;
});
