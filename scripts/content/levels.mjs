/**
 * Levels of words and phrases, and their sources. See "Levels and priority" in CONTENT-NOTES.md.
 *
 *   npm run levels                     compares src/data with the sources in sources/levels.json
 *   npm run levels -- --update         looks up entries that are not there yet; --all looks up every entry again
 *   npm run levels -- --rank file.json sorts candidates: [{"english": "keep going", "usefulness": 9}]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const data = new URL('../../src/data/', import.meta.url);
const reviewsFile = new URL('reviewed.json', import.meta.url);
/** The downloaded lists and what was found in them. Git ignores all of it. Don't delete levels.json there: some of its levels were chosen by hand. */
const cache = new URL('sources/', import.meta.url);
const evidenceFile = new URL('levels.json', cache);

const SOURCES = {
  'cefrj.csv': 'https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-vocabulary-profile-1.5.csv',
  'octanove.csv': 'https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/octanove-vocabulary-profile-c1c2-1.0.csv',
  'oxford.json': 'https://raw.githubusercontent.com/rapids2/oxford5000/main/data.json',
  'subtlex.zip': 'https://www.ugent.be/pp/experimentele-psychologie/en/research/documents/subtlexus/subtlexus2.zip',
};
/** Looked up again with --all. The others, like Cambridge and the Oxford Phrase List, were read from PDFs and stay. */
const AUTOMATIC = ['CEFR-J', 'Octanove', 'Oxford'];

const POS = {
  'transitive verb': 'verb', 'intransitive verb': 'verb', 'modal verb': 'verb', 'modal auxiliary': 'verb', 'be-verb': 'verb', 'do-verb': 'verb', 'have-verb': 'verb',
  numeral: 'number', exclamation: 'interjection', 'infinitive-to': 'preposition',
  ...Object.fromEntries(['noun', 'verb', 'adjective', 'adverb', 'preposition', 'conjunction', 'pronoun', 'determiner', 'number', 'interjection'].map(pos => [pos, pos])),
};

const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
/** In one go, so that nobody reads half a file. */
const write = (file, text) => {
  const draft = new URL(`${file.href}.new`);
  writeFileSync(draft, text);
  renameSync(draft, file);
};

const download = async name => {
  const file = new URL(name, cache);
  if (existsSync(file)) return file;
  mkdirSync(cache, { recursive: true });
  console.log(`Downloading ${SOURCES[name]}`);
  const response = await fetch(SOURCES[name], { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`${SOURCES[name]} answered ${response.status}`);
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  return file;
};

/** word -> part of speech -> source -> levels */
const loadPublished = async () => {
  const words = new Map();
  const add = (word, rawPos, source, level) => {
    const pos = POS[rawPos];
    if (!pos || !LEVELS.includes(level)) return;
    const key = word.trim().toLowerCase();
    if (!words.has(key)) words.set(key, {});
    const levels = (((words.get(key)[pos] ??= {})[source]) ??= []);
    if (!levels.includes(level)) levels.push(level);
  };
  for (const [name, source] of [['cefrj.csv', 'CEFR-J'], ['octanove.csv', 'Octanove']]) {
    for (const line of readFileSync(await download(name), 'utf8').split(/\r?\n/).slice(1)) {
      const [headword = '', pos, level] = line.split(',');
      for (const word of headword.split('/')) add(word, pos, source, level);
    }
  }
  for (const { w, d } of readJson(await download('oxford.json')).words) for (const [pos, level] of d) add(w, pos, 'Oxford', level);
  return words;
};

/** word -> how often it is said, and in how many of the films and series */
const loadSpeech = async () => {
  const text = execFileSync('unzip', ['-p', fileURLToPath(await download('subtlex.zip'))], { encoding: 'utf8', maxBuffer: 1e8 });
  return new Map(
    text.split(/\r?\n/).slice(1).filter(Boolean).map(line => {
      const cells = line.split('\t');
      // Zipf: 3 is once in a million words, 6 is a thousand times
      return [cells[0].toLowerCase(), { zipf: Math.round((Math.log10(Number(cells[5])) + 3) * 100) / 100, films: Number(cells[7]) }];
    })
  );
};

/** "to shoes" -> "shoes", "shoe" */
const getBases = text => {
  const word = text.toLowerCase().replace(/^(to|a|an|the) /, '');
  return [
    word,
    ...(word.endsWith('ies') ? [`${word.slice(0, -3)}y`] : []),
    ...(word.endsWith('es') ? [word.slice(0, -2)] : []),
    ...(word.endsWith('s') && !word.endsWith('ss') ? [word.slice(0, -1)] : []),
    word.replace(/-/g, ' '),
    word.replace(/ /g, '-'),
    word.replace(/ /g, ''),
  ];
};
const ENDINGS = [['ing', ''], ['ing', 'e'], ['ed', ''], ['ed', 'e'], ['er', ''], ['est', ''], ['ly', '']];
const IRREGULAR = {
  is: 'be', are: 'be', was: 'be', went: 'go', made: 'make', got: 'get', better: 'good', best: 'good', worst: 'bad', feet: 'foot', said: 'say',
  broken: 'break', told: 'tell', lost: 'lose', left: 'leave', men: 'man',
};

/** The easiest level of a word in any list, as a number. */
const getWordLevel = (word, published) => {
  const forms = [word, IRREGULAR[word] ?? word, ...getBases(word), ...ENDINGS.filter(([end]) => word.endsWith(end)).map(([end, other]) => word.slice(0, -end.length) + other)];
  for (const form of forms) {
    const found = Object.values(published.get(form) ?? {}).flatMap(Object.values).flat().map(level => LEVELS.indexOf(level));
    if (found.length > 0) return Math.min(...found);
  }
  return undefined;
};

/** "pull someone's leg" -> "pull his leg": what a book has. Google Books counts at most five words. */
const toBookText = phrase =>
  phrase.toLowerCase().replace(/’/g, "'").replace(/[!?.,]/g, '').replace(/\b(?:someone|somebody)'s/g, 'his')
    .replace(/^(?:someone|something) | (?:someone|something)$/g, '').replace(/\b(?:someone|something)\b/g, 'him').split(' ').slice(0, 5).join(' ');

const toKey = name => name.toLowerCase().replace(/[^a-z]/g, '');
const wait = time => new Promise(resolve => setTimeout(resolve, time));

/**
 * How often in a million words of fiction from 2010 to 2019, by phrase. 0: Google Books does not have it. A phrase that got no answer is
 * missing: Google refuses after too many questions, so they are asked ten at once.
 */
const countInBooks = async phrases => {
  const counts = new Map();
  for (let start = 0; start < phrases.length; start += 10) {
    const part = phrases.slice(start, start + 10);
    const query = new URLSearchParams({ content: part.map(toBookText).join(','), year_start: '2010', year_end: '2019', corpus: 'en-fiction-2019', smoothing: '0', case_insensitive: 'true' });
    for (const pause of [500, 5000, 15000]) {
      try {
        const response = await fetch(`https://books.google.com/ngrams/json?${query}`, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) throw new Error(String(response.status));
        const found = await response.json();
        for (const phrase of part) {
          const same = found.filter(({ ngram }) => toKey(ngram.replace(' (All)', '')) === toKey(toBookText(phrase)));
          const count = Math.max(0, ...same.map(({ timeseries }) => (timeseries.reduce((sum, value) => sum + value, 0) / timeseries.length) * 1e6));
          counts.set(phrase, Number(count.toPrecision(2)));
        }
        await wait(500);
        break;
      } catch {
        await wait(pause);
      }
    }
  }
  const missing = phrases.filter(phrase => !counts.has(phrase));
  if (missing.length > 0) console.log(`No answer from Google Books, try again later: ${missing.join(', ')}`);
  return counts;
};

/**
 * For a phrase without a published level: halfway between its hardest word and how rare it is, and never easier than that word.
 * Tested on phrases of the Oxford Phrase List: 3 of 10 are exact, 8 of 10 at most one level off.
 */
const RARE = [100, 30, 0.03, 0.01];
const estimate = (phrase, perMillion, published) => {
  const words = toBookText(phrase).split(/[ -]/).filter(word => word && word !== 'him' && word !== 'his');
  const levels = words.map(word => ({ word, level: getWordLevel(word, published) ?? LEVELS.indexOf('B2') }));
  const hardest = levels.reduce((best, item) => (item.level > best.level ? item : best));
  const rarity = !perMillion ? undefined : RARE.filter(limit => perMillion < limit).length;
  const level = rarity === undefined ? hardest.level : Math.min(4, Math.max(hardest.level, Math.round((hardest.level + rarity) / 2 + 0.25)));
  return { hardest: `${hardest.word} ${LEVELS[hardest.level]}`, level: LEVELS[level] };
};

/** Every word and phrase with the level of its list. Progress has its own ids for each kind, so the key needs both. */
const loadEntries = () => {
  const topics = readFileSync(new URL('../../src/topics.ts', import.meta.url), 'utf8');
  const levels = new Map();
  for (const stage of topics.split(/(?=label: ')/).slice(1)) {
    const label = /label: '([^']*)'/.exec(stage)[1];
    const [, one, many = ''] = /level: (?:'(\w+)'|\{([^}]*)\})/.exec(stage) ?? [];
    const each = Object.fromEntries([...many.matchAll(/(\d+): '(\w+)'/g)].map(([, number, level]) => [number, level]));
    for (const [, number] of (/topics: \{([\s\S]*?)\n {4}\}/.exec(stage)?.[1] ?? '').matchAll(/^\s*(\d+):/gm)) levels.set(`${label} ${number}`, one ?? each[number]);
  }
  return readdirSync(data).filter(file => /^vocabulary-|\.phrases\.json$/.test(file)).flatMap(file => {
    const [, label, number] = /^(.*)-(\d+)\./.exec(file);
    const level = levels.get(`${label.replace('phrasal-verbs', 'phrasal verbs')} ${number}`);
    const kind = file.startsWith('vocabulary') ? 'words' : 'phrases';
    return readJson(new URL(file, data)).map(entry => ({ ...entry, file, kind, key: `${kind}:${entry.id}`, listLevel: level === 'Start' ? 'A1' : level }));
  });
};

const loadEvidence = () => (existsSync(evidenceFile) ? readJson(evidenceFile) : { about: '', entries: {} });
const saveEvidence = ({ about, entries }) => {
  const order = ([a], [b]) => a.localeCompare(b, 'en', { numeric: true });
  const lines = Object.entries(entries).sort(order).map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value)}`);
  write(evidenceFile, `{\n  "about": ${JSON.stringify(about)},\n  "entries": {\n${lines.join(',\n')}\n  }\n}\n`);
};

const lookUp = (entry, old, published, speech, books) => {
  const names = [entry.english, ...(entry.british ?? [])].flatMap(getBases);
  // SUBTLEX counts single words: "wakeup" would say nothing about "wake up"
  const said = entry.english.includes(' ') ? undefined : names.map(name => speech.get(name)).find(Boolean);
  const result = { english: entry.english, ...(said ?? {}) };
  const isPhrase = entry.kind === 'phrases';
  if (entry.english.includes(' ')) {
    const perMillion = old?.perMillion ?? books.get(entry.english);
    if (perMillion !== undefined) result.perMillion = perMillion;
  }
  const count = entry.senses?.length ?? 1;
  result.senses = Array.from({ length: count }, (_, index) => {
    const pos = entry.senses?.[index]?.pos;
    const kept = Object.entries(old?.senses?.[index]?.sources ?? {}).filter(([source]) => !AUTOMATIC.includes(source));
    const found = names.map(name => published.get(name)).find(Boolean) ?? {};
    const automatic = isPhrase
      ? Object.values(found).reduce((all, sources) => ({ ...all, ...sources }), {})
      : names.map(name => published.get(name)?.[pos]).find(Boolean) ?? {};
    const sources = { ...automatic, ...Object.fromEntries(kept) };
    const chosen = old?.senses?.[index]?.chosen;
    return Object.keys(sources).length > 0
      ? { sources, ...(chosen && { chosen }) }
      : { sources, ...(isPhrase && { estimate: estimate(entry.english, result.perMillion ?? (said && 10 ** (said.zipf - 3)), published) }) };
  });
  return result;
};

const update = async all => {
  const evidence = loadEvidence();
  const [published, speech] = [await loadPublished(), await loadSpeech()];
  const entries = loadEntries();
  const isOld = ({ key, english, senses = [] }) => evidence.entries[key]?.english !== english || evidence.entries[key].senses.length !== senses.length;
  const wanted = entries.filter(entry => all || isOld(entry));
  const isNew = ({ key, english }) => english.includes(' ') && evidence.entries[key]?.perMillion === undefined;
  const asked = wanted.filter(isNew);
  const books = await countInBooks([...new Set(asked.map(({ english }) => english))]);
  const ready = wanted.filter(entry => !isNew(entry) || books.has(entry.english));
  for (const entry of ready) {
    const old = evidence.entries[entry.key];
    evidence.entries[entry.key] = lookUp(entry, old?.english === entry.english ? old : undefined, published, speech, books);
  }
  const keys = new Set(entries.map(({ key }) => key));
  for (const key of Object.keys(evidence.entries)) if (!keys.has(key)) delete evidence.entries[key];
  saveEvidence(evidence);
  console.log(`${ready.length} of ${wanted.length} entries looked up in levels.json`);
};

const distance = (a, b) => Math.abs(LEVELS.indexOf(a) - LEVELS.indexOf(b));

const report = () => {
  const { entries: evidence } = loadEvidence();
  const counts = {};
  const problems = [];
  for (const { key, file, english, senses, listLevel } of loadEntries()) {
    const count = (counts[listLevel] ??= { meanings: 0, published: 0, estimated: 0, 'other than the list': 0 });
    senses?.forEach(({ pos, level, estimated }, index) => {
      const found = evidence[key]?.senses[index];
      const name = `${file}: "${english}"${pos ? ` (${pos})` : ''}`;
      count.meanings++;
      count[estimated ? 'estimated' : 'published']++;
      if (level !== listLevel) count['other than the list']++;
      if (distance(level, listLevel) >= 2) problems.push(`${name} is ${level}, its list ${listLevel}`);
      const published = Object.values(found?.sources ?? {}).flat();
      if (!estimated && !published.includes(level)) problems.push(`${name} is ${level}, but no source says so`);
      if (estimated && published.length > 0) problems.push(`${name} is estimated, but has published levels: ${published.join(', ')}`);
      if (estimated && found?.estimate && distance(level, found.estimate.level) >= 2) problems.push(`${name} is ${level}, but the estimate is ${found.estimate.level}`);
    });
  }
  console.table(counts);
  console.log(problems.length > 0 ? `To look at:\n${problems.join('\n')}` : 'Every level has its source or estimate.');
};

/** 0 to 10. Frequency counts most, then how many films use it, then how useful it is for building sentences. */
const rank = async file => {
  const [published, speech] = [await loadPublished(), await loadSpeech()];
  const taken = new Map(loadEntries().flatMap(({ english, alternatives = [], file: list }) => [english, ...alternatives].map(name => [name.toLowerCase(), list])));
  const reviews = readJson(reviewsFile).entries;
  const rows = [];
  const candidates = readJson(file);
  const books = await countInBooks(candidates.map(({ english }) => english).filter(english => english.includes(' ')));
  for (const { english, usefulness = reviews[english]?.usefulness } of candidates) {
    const said = speech.get(english.toLowerCase());
    const perMillion = said ? 10 ** (said.zipf - 3) : books.get(english);
    const frequency = !perMillion ? undefined : Math.min(10, Math.max(0, (Math.log10(perMillion) + 2) * 2.5));
    const contexts = said ? Math.min(10, said.films / 5) : undefined;
    const parts = [[frequency, 5], [contexts, 3], [usefulness, 2]].filter(([value]) => value !== undefined);
    // Without a frequency the others would look too good
    const score = frequency === undefined ? 0 : parts.reduce((sum, [value, weight]) => sum + value * weight, 0) / Math.max(1, parts.reduce((sum, [, weight]) => sum + weight, 0));
    const sources = Object.entries(getBases(english).map(name => published.get(name)).find(Boolean) ?? {}).flatMap(([pos, found]) => Object.entries(found).map(([source, levels]) => `${pos} ${levels.join('/')} ${source}`));
    const level = sources.join(', ') || `${estimate(english, perMillion, published).level} estimated`;
    rows.push({ english, priority: Number(score.toFixed(1)), 'per million': perMillion === undefined ? '?' : Number(perMillion.toPrecision(2)), 'films %': said?.films, usefulness, level, 'already in': taken.get(english.toLowerCase()) ?? '' });
  }
  console.table(rows.sort((a, b) => b.priority - a.priority));
};

const options = process.argv.slice(2);
if (options.includes('--rank')) await rank(options[options.indexOf('--rank') + 1]);
else {
  if (options.includes('--update') || options.includes('--all')) await update(options.includes('--all'));
  report();
}
