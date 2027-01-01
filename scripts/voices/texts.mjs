import path from 'node:path';
import { createServer } from 'vite';

const root = path.resolve(import.meta.dirname, '../..');

/** Texts that are not in the word lists. */
const OTHER_TEXTS = ['This is how your sentences will sound.'];

/** "Word Traps" and "word-traps" are the same tile. */
const simplify = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** What is chosen with --level, --tile and --without, as the app shows it: the A2 texts of Shadowing are offered at B1 too. */
const loadFilter = async (server, { level = [], tile = [], without = [] }) => {
  const { STUDY_LEVELS } = await server.ssrLoadModule('/src/levels.ts');
  const { SECTIONS, getLevelLists } = await server.ssrLoadModule('/src/sections.ts');
  const { getTopicLevel } = await server.ssrLoadModule('/src/grammar.ts');
  const tiles = [...SECTIONS, { id: 'grammar', title: 'Grammar' }];
  const findLevel = name => {
    const found = STUDY_LEVELS.find(other => simplify(other) === simplify(name));
    if (!found) throw new Error(`No level "${name}". Choose from: ${STUDY_LEVELS.join(', ')}`);
    return found;
  };
  const findTile = name => {
    const found = tiles.find(({ id, title }) => [id, simplify(title)].includes(simplify(name)));
    if (!found) throw new Error(`No tile "${name}". Choose from: ${tiles.map(({ id }) => id).join(', ')}`);
    return found.id;
  };
  const levels = level.length > 0 ? level.map(findLevel) : ['All'];
  const [only, left] = [tile.map(findTile), without.map(findTile)];
  const chosen = tiles.map(({ id }) => id).filter(id => (only.length === 0 || only.includes(id)) && !left.includes(id));
  const names = new Set(
    chosen.filter(id => id !== 'grammar').flatMap(id => levels.flatMap(name => getLevelLists(id, name).map(list => list.name))),
  );
  return {
    hasList: ({ name }) => names.has(name),
    hasTopic: topic => chosen.includes('grammar') && (level.length === 0 || levels.includes(getTopicLevel(topic))),
  };
};

/**
 * Every text that the app can read aloud, collected with the app's own code. A new kind of text is added here.
 * `choice` is a test for the names of lists, or the options of the command line: then only the texts of these lists.
 * `list` is the name of one file in src/data, like "shadowing-2"; `level`, `tile` and `without` are lists of names.
 */
export const getTexts = async (choice = {}) => {
  const server = await createServer({
    root,
    // Its own: in the shared folder it would break a running "npm run dev", which then shows an empty page
    cacheDir: path.join(import.meta.dirname, 'preview/vite'),
    server: { middlewareMode: true, hmr: false, watch: null },
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { dictionaries, getListEntries } = await server.ssrLoadModule('/src/dictionaries.ts');
    const { getDictionaryName } = await server.ssrLoadModule('/src/utils/dictionarySchema.ts');
    const { splitWords } = await server.ssrLoadModule('/src/utils/lookup.ts');
    const { getRecordingName } = await server.ssrLoadModule('/src/utils/recordingName.ts');
    /** Text -> where it stands first, as it is written after --list. */
    const sources = new Map();
    let source = 'other';
    const collect = () => {
      const texts = new Set();
      return Object.assign(texts, {
        add: text => {
          if (!sources.has(text)) sources.set(text, source);
          return Set.prototype.add.call(texts, text);
        },
      });
    };
    const sentences = collect();
    OTHER_TEXTS.forEach(text => sentences.add(text));
    const words = collect();
    /** Texts whose words are highlighted while they are read. */
    const timed = new Set();
    /** "meet, met, met" -> its parts. They are recorded one by one, so that there is a pause between them. */
    const joined = new Map();
    const addForms = (forms, spoken) => {
      const text = forms.flatMap(form => form.split(' / ')).join(', ');
      const parts = spoken.flatMap(form => form.split(' / '));
      parts.forEach(part => words.add(part));
      joined.set(text, parts);
      if (!sources.has(text)) sources.set(text, source);
    };
    /** Sentences on the screen. Each word in them can be looked up and heard. */
    const shown = collect();
    const addPhrases = (phrases = []) =>
      phrases.forEach(phrase => {
        sentences.add(phrase);
        shown.add(phrase);
      });

    const { GRAMMAR, getTopicTexts } = await server.ssrLoadModule('/src/grammar.ts');
    const { list, level, tile, without } = choice;
    const isChosen = typeof choice === 'function' ? choice : name => !list || [name, name.replace('.phrases', '')].includes(getDictionaryName(list));
    // Its topics are not lists: "--list grammar" is all of them
    const hasGrammar = typeof choice === 'function' ? choice('grammar') : !list || list === 'grammar';
    const { hasList, hasTopic } = level || tile || without ? await loadFilter(server, choice) : { hasList: () => true, hasTopic: () => true };
    const named = dictionaries.filter(({ name }) => isChosen(name));
    if (named.length === 0 && !hasGrammar) throw new Error(`No list "${list}" in src/data`);
    const chosen = named.filter(hasList);
    const grammar = hasGrammar ? GRAMMAR.filter(hasTopic) : [];
    if (chosen.length + grammar.length === 0) throw new Error('No list has this level and tile');
    for (const dictionary of chosen) {
      source = dictionary.name.replace('phrasal verbs', 'phrasal-verbs').replace(/ (?=\d)/, '-').replace('.phrases', '');
      for (const entry of getListEntries(dictionary)) {
        if (dictionary.mode === 'words' || dictionary.mode === 'phrases') words.add(entry.english);
        if (dictionary.mode === 'letters') words.add(entry.speech);
        addPhrases(entry.phrases);
      }
      for (const item of dictionary.items) {
        if (dictionary.mode === 'shadowing') {
          const pieces = [...item.easy, ...item.original];
          addPhrases(pieces);
          pieces.forEach(piece => timed.add(piece));
        }
        addPhrases(item.phrases);
        if (dictionary.mode === 'mixups' || dictionary.mode === 'prepositions') {
          addForms(
            item.words.map(word => word.english),
            // "to live" is only for the single word
            item.words.map(({ english, speech }) => speech?.replace(/^to /, '') ?? english),
          );
          for (const word of item.words) {
            words.add(word.speech ?? word.english);
            addPhrases(word.phrases);
          }
        }
        for (const { text, right } of item.facts ?? []) {
          addPhrases([text]);
          if (right) shown.add(right);
        }
        if (dictionary.mode === 'talk') {
          addForms(
            item.items.map(talk => talk.english),
            item.items.map(talk => talk.english),
          );
          for (const { choice, talks } of item.items) {
            for (const { line, reply } of [...talks, choice]) addPhrases([line, reply]);
            shown.add(choice.situation);
          }
        }
        if (dictionary.mode === 'irregular') {
          const forms = ['base', 'past', 'participle'];
          addForms(
            forms.map(form => item[form]),
            forms.map(form => item.speech?.[form] ?? item[form]),
          );
          for (const form of forms) {
            const examples = item.examples?.[form] ?? [];
            addPhrases(examples);
            examples.forEach((example, i) => sentences.add(item.speechExamples?.[form]?.[i] ?? example));
          }
        }
      }
    }
    for (const topic of grammar) {
      source = `grammar, ${topic.id}`;
      const { spoken, shown: others } = getTopicTexts(topic);
      addPhrases(spoken);
      others.forEach(text => shown.add(text));
    }
    for (const sentence of shown) {
      source = sources.get(sentence);
      for (const { isWord, text } of splitWords(sentence)) {
        if (isWord) words.add(text.toLowerCase().replace(/’/g, "'"));
      }
    }
    for (const sentence of sentences) words.delete(sentence);

    return [
      ...[...sentences].map(text => ({
        text,
        isWord: false,
        ...(timed.has(text) && { words: splitWords(text).flatMap(piece => (piece.isWord ? [piece.text] : [])) }),
      })),
      ...[...words].map(text => ({ text, isWord: true })),
      ...[...joined].map(([text, parts]) => ({ text, isWord: true, parts: parts.map(getRecordingName) })),
    ].map(entry => ({ ...entry, name: getRecordingName(entry.text), source: sources.get(entry.text) }));
  } finally {
    await server.close();
  }
};
