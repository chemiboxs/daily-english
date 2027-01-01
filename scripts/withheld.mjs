import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { getTexts } from './voices/texts.mjs';

/**
 * src/withheld has texts that must not be published yet, with their titles, meanings, word times and pronunciation: Peter Pan,
 * until the UK rights are settled, and The Time Machine, until 2 January 2027 (see CONTENT-NOTES.md, Books and copyright). Git
 * ignores the folder, so it is only on this computer. `npm run dev` and the recording tool use it, a build does not.
 */
/** Words that only these texts have, so that a retyped or moved text is found too. */
const MARKS = ['Peter and Wendy', 'Tinker Bell', 'Mrs. Darling', 'Kensington Gardens', 'Time Traveller'];

export const root = path.resolve(import.meta.dirname, '..');
const folder = path.join(root, 'src/withheld');
const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter(file => file.startsWith('shadowing-')) : [];
const lists = new Set(files.map(file => file.replace('.json', '').replace('-', ' ')));
/** Only letters, so that quotes, escapes and line breaks make no difference. */
const simplify = text => text.replace(/\\u[0-9a-f]{4}|\\[nrt]/gi, '').replace(/[^a-z]/gi, '').toLowerCase();

/** What only the withheld lists use: the names of their recordings. `isShared` tells whether another list has a text too. */
export const findOwn = async () => {
  if (lists.size === 0) return { isShared: () => false, names: new Set() };
  const withheld = await getTexts(name => lists.has(name));
  const others = await getTexts(name => !lists.has(name));
  const shared = new Set(others.map(({ name }) => name));
  const own = withheld.filter(({ name }) => !shared.has(name));
  const published = simplify(others.map(({ text }) => text).join('|'));
  return {
    isShared: text => published.includes(simplify(text)),
    names: new Set(own.map(({ name }) => name)),
  };
};

/**
 * Recordings are named by a code, so Git on this computer gets a list of the ones to ignore. `names` are all of them: a word that
 * a published text uses too is taken off the list, or its recording would be missing on the site.
 */
export const hideFromGit = names => {
  // Without the folder nobody knows what is withheld: the list stays
  if (!fs.existsSync(folder)) return;
  const file = path.resolve(root, execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], { cwd: root, encoding: 'utf8' }).trim());
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const others = old.split('\n').filter(line => line && !line.startsWith('/public/voices/*/'));
  const content = [...others, ...[...names].sort().map(name => `/public/voices/*/${name}.m4a`), ''].join('\n');
  if (content !== old) fs.writeFileSync(file, content);
};

const listFiles = folder => fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name));

/** Stops with an error if anything withheld is in the built app. */
export const checkRelease = (built, { names, isShared }) => {
  const texts = files.flatMap(file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'))).flatMap(({ english, easy, original }) => [english, ...easy, ...original]);
  const wanted = [...texts.filter(text => text.split(' ').length > 3 && !isShared(text)), ...MARKS].map(text => [text, simplify(text)]);
  const found = listFiles(built).flatMap(file => {
    if (names.has(path.parse(file).name)) return [`${path.relative(built, file)}: a recording`];
    if (!/\.(js|css|html|json|map|webmanifest|txt|xml)$/.test(file)) return [];
    const content = simplify(fs.readFileSync(file, 'utf8'));
    return wanted.filter(([, text]) => content.includes(text)).map(([text]) => `${path.relative(built, file)}: "${text}"`);
  });
  if (found.length > 0) throw new Error(`Not published yet, but in the built app (${found.length}):\n${found.slice(0, 10).join('\n')}`);
};

/** Stops if the recordings in the built app are only a link: deleting the withheld ones would delete the originals. */
const checkCopied = voices => {
  const folders = [voices, ...fs.readdirSync(voices).map(name => path.join(voices, name))];
  const link = folders.find(folder => fs.lstatSync(folder).isSymbolicLink());
  const isOriginal = fs.realpathSync(voices) === fs.realpathSync(path.join(root, 'public/voices'));
  if (link || isOriginal) throw new Error(`${link ?? voices} leads to other recordings. Delete this link and build again. Nothing was deleted.`);
};

/** Leaves the withheld lists out of every build. */
export const withhold = () => {
  let own;
  let output;
  return {
    name: 'withhold-lists',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      output = path.resolve(config.root, config.build.outDir);
    },
    async buildStart() {
      own = await findOwn();
    },
    load(id) {
      const file = path.normalize(id.split('?')[0]);
      if (path.dirname(file) === folder) return /(shadowing-\d+|topics)\.json$/.test(file) ? '[]' : '{}';
    },
    // After the recordings were copied from public/
    closeBundle: {
      order: 'post',
      sequential: true,
      handler(error) {
        if (error || !own) return;
        const voices = path.join(output, 'voices');
        checkCopied(voices);
        for (const file of listFiles(voices)) if (own.names.has(path.parse(file).name)) fs.rmSync(file);
        checkRelease(output, own);
      },
    },
  };
};
