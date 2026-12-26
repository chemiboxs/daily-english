import { dictionaries } from './dictionaries';
import glossary from './glossary.json';
import { findGap } from './sentences';
import { PhraseMeaning, createLookup } from './utils/lookup';

/** With the words of the texts that are not published yet. */
const allMeanings = Object.values(import.meta.glob<Partial<typeof glossary>>('./withheld/glossary.json', { eager: true, import: 'default' })).reduce<typeof glossary>(
  (all, { words, forms, ownSentencesOnly = [] }) => ({
    words: { ...all.words, ...words },
    forms: { ...all.forms, ...forms },
    ownSentencesOnly: [...all.ownSentencesOnly, ...ownSentencesOnly],
  }),
  glossary,
);

const inMode = (mode: 'words' | 'phrases'): PhraseMeaning[] =>
  dictionaries.flatMap(dictionary =>
    dictionary.mode === mode
      ? dictionary.items.flatMap(({ english, british = [], ukrainian, phrases }) =>
          [english, ...british].map(name => ({ english: name, ukrainian, phrases }))
        )
      : []
  );
const verbs = dictionaries.flatMap(dictionary => (dictionary.mode === 'irregular' ? dictionary.items : []));
const mixUps = dictionaries.flatMap(dictionary => (dictionary.mode === 'mixups' ? dictionary.items : []));

const talks = dictionaries.flatMap(dictionary =>
  dictionary.mode === 'talk' ? dictionary.items.flatMap(({ items }) => items) : []
);

const irregular = new Map<string, string>();
for (const { base, past, participle } of verbs) {
  for (const form of `${past}/${participle}`.split('/').map(variant => variant.trim().toLowerCase())) {
    if (form !== base && !irregular.has(form)) irregular.set(form, base);
  }
}

/** Explains the words of the example sentences without the internet. */
export const { findWord, findPhrase } = createLookup({
  glossary: allMeanings,
  taught: [
    ...inMode('words'),
    ...verbs.map(({ base, ukrainian }) => ({ english: base, ukrainian })),
    ...mixUps.flatMap(({ words }) => words.map(({ english, ukrainian, phrases }) => ({ english, ukrainian, phrases }))),
    ...inMode('phrases'),
    ...talks.map(({ english, ukrainian, talks: lines, choice }) => ({
      english,
      ukrainian,
      phrases: [...lines, choice].map(({ reply }) => reply),
    })),
  ],
  irregular,
  findGap,
});
