import path from 'node:path';
import { createServer } from 'vite';

const root = path.resolve(import.meta.dirname, '../..');

/** Texts that are not in the word lists. */
const OTHER_TEXTS = ['This is how your sentences will sound.'];

/**
 * Every text that the app can read aloud, collected with the app's own code. A new kind of text is added here.
 * `list` is the name of one file in src/data, like "shadowing-2", or a test for the names of lists: then only their texts.
 */
export const getTexts = async list => {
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
    const isChosen = typeof list === 'function' ? list : name => !list || [name, name.replace('.phrases', '')].includes(getDictionaryName(list));
    const chosen = dictionaries.filter(({ name }) => isChosen(name));
    // Its topics are not lists: "--list grammar" is all of them
    const grammar = (typeof list === 'function' ? list('grammar') : !list || list === 'grammar') ? GRAMMAR : [];
    if (chosen.length + grammar.length === 0) throw new Error(`No list "${list}" in src/data`);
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
