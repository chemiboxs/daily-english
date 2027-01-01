import { Dictionary, getDictionaries } from './dictionaries';
import { getSectionLists } from './sections';
import { Letter, Word } from './types/vocabulary';
import { isClearlyDifferent } from './utils/answer';
import { shuffle } from './utils/shuffle';

const OPTIONS = 4;
const LETTER_OPTIONS = 8;
/** Three of these are shown, so that a word does not always come with the same ones. */
const SIMILAR = 5;

/** Words of the lists that sound the same in American or British English. They are never offered together. */
const SAME_SOUND = [
  ['no', 'know'], ['two', 'too'], ['four', 'for'], ['see', 'sea'], ['meet', 'meat'], ['ant', 'aunt'], ['weak', 'week'],
  ['flower', 'flour'], ['bored', 'board'], ['drawer', 'draw'], ['wood', 'would'], ['pear', 'pair'], ['write', 'right'],
  ['here', 'hear'], ['where', 'wear'], ['son', 'sun'], ['red', 'read'], ['close', 'clothes'],
  ['pour', 'poor'], ['sew', 'so'], ['dye', 'die'], ['steel', 'steal'], ['root', 'route'],
];

const soundsSame = (a: string, b: string): boolean => SAME_SOUND.some(words => words.includes(a) && words.includes(b));

/**
 * Letters whose names are often mixed up: they sound alike ("GJ"), or a Ukrainian letter that looks the same has another
 * sound ("HN", "PR", "XH"). At most five of them are offered, the others are any letters.
 */
const CONFUSED = [
  'AEI', 'AR', 'AH', 'UYI', 'OU', 'GJ', 'GH', 'JK', 'CKQ', 'CSZ', 'QWVU', 'BV', 'BPDTG', 'FHS', 'FX', 'XS', 'XH', 'MNL', 'HN', 'PR',
];
const CONFUSED_OPTIONS = 5;

const createLetterOptions = (letter: Letter): Letter[] => {
  const all = new Map(getDictionaries('letters').flatMap(list => (list.mode === 'letters' ? list.items : [])).map(item => [item.english, item]));
  const others = shuffle([...all.values()].filter(({ english }) => english !== letter.english));
  const isConfused = ({ english }: Letter) => CONFUSED.some(group => group.includes(letter.english) && group.includes(english));
  const confused = others.filter(isConfused).slice(0, CONFUSED_OPTIONS);
  const rest = others.filter(other => !confused.includes(other));
  return shuffle([letter, ...confused, ...rest.slice(0, LETTER_OPTIONS - 1 - confused.length)]);
};

/** Letters that stand for one sound, roughly: enough to tell that "nose" is closer to "toes" than to "now". */
const SOUNDS: [RegExp, string][] = [
  [/^(one|once)/, 'wan'], [/^eye/, 'Y'], [/^i$/, 'Y'], [/^(who)/, 'hU'], [/^two$/, 'tU'], [/^kn/, 'n'], [/^wr/, 'r'], [/mb$/, 'm'],
  [/eigh|aigh/g, 'A'], [/igh/g, 'Y'], [/ought|aught/g, 'ot'], [/tion/g, 'Sn'], [/ture$/, 'Cr'], [/tch|ch/g, 'C'], [/sh/g, 'S'], [/th/g, 'T'],
  [/ph/g, 'f'], [/ck/g, 'k'], [/qu/g, 'kw'], [/wh/g, 'w'], [/dge/g, 'j'], [/c(?=[eiy])/g, 's'], [/c/g, 'k'], [/x/g, 'ks'],
  [/([a-df-np-z])\1/g, '$1'], [/ee|ea|ie(?=[a-z])/g, 'I'], [/oo|ew|ue$/g, 'U'], [/oa|ow$/g, 'O'], [/ou|ow/g, 'W'], [/ai|ay|ey$/g, 'A'],
  [/oi|oy/g, 'Q'], [/au|aw/g, 'o'],
  // The silent "e" makes the vowel long: "bit" and "bite"
  [/a([^aeiouyAIOUYWQ ])e(?=s?$)/, 'A$1'], [/i([^aeiouyAIOUYWQ ])e(?=s?$)/, 'Y$1'], [/o([^aeiouyAIOUYWQ ])e(?=s?$)/, 'O$1'],
  [/u([^aeiouyAIOUYWQ ])e(?=s?$)/, 'U$1'], [/^([^aeiouyAIOUYWQ]+)e$/, '$1I'], [/^([^aeiouyAIOUYWQ]+)y$/, '$1Y'], [/^([^aeiouyAIOUYWQ]+)o$/, '$1O'],
  [/y$/, 'i'], [/([^aeiouyAIOUYWQ])e$/, '$1'],
];

const toSounds = (english: string): string =>
  SOUNDS.reduce((text, [letters, sound]) => text.replace(letters, sound), english.toLowerCase().replace(/[^a-z ]/g, ''));

const VOWELS = 'aeiouyAIOUYWQ';
/** Sounds that Ukrainian speakers mix up: "bag" and "back", "thin" and "sin", "vet" and "wet". */
const CLOSE_SOUNDS = ['bp', 'dt', 'gk', 'vfw', 'szT', 'Tftd', 'SCj', 'mn', 'iIe', 'uU', 'ae', 'ao', 'oO', 'eA'];

const getCost = (a: string, b: string): number => {
  if (a === b) return 0;
  if (CLOSE_SOUNDS.some(group => group.includes(a) && group.includes(b))) return 0.4;
  return VOWELS.includes(a) === VOWELS.includes(b) ? (VOWELS.includes(a) ? 0.7 : 0.9) : 1.2;
};

/** How much has to be changed to get the other word. */
const countChanges = (a: string, b: string): number => {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + getCost(a[i - 1], b[j - 1])));
    }
    row = next;
  }
  return row[b.length];
};

/** The higher, the easier two words are to confuse. The beginning and the end are heard best. */
const getSimilarity = (a: string, b: string): number =>
  1 - countChanges(a, b) / Math.max(a.length, b.length) +
  (a[0] === b[0] ? 0.05 : 0) +
  (a.slice(-2) === b.slice(-2) ? 0.1 : 0) -
  (a.split(' ').length === b.split(' ').length ? 0 : 1);

/** The first words of the list that cannot be taken for the word or for each other. */
const pickDifferent = (word: Word, others: Word[], count: number): Word[] => {
  const chosen: Word[] = [];
  for (const other of others) {
    if (chosen.length === count) break;
    if ([word, ...chosen].every(one => one.id !== other.id && isClearlyDifferent(one, other) && !soundsSame(one.english, other.english))) {
      chosen.push(other);
    }
  }
  return chosen;
};

/** A word from a later list is offered only if it is clearly more similar. */
const LATER = 0.1;

/** Words that sound alike, from all the lists. Those of this list and of the ones before it are preferred. */
const pickSimilar = (word: Word, name: string): Word[] => {
  const lists = getSectionLists('words');
  const own = lists.findIndex(list => list.name === name);
  const sounds = toSounds(word.english);
  const ranked = lists
    .flatMap((list, index) =>
      list.mode === 'words'
        ? list.items.map(other => ({ other, similarity: getSimilarity(sounds, toSounds(other.english)) - (index > own ? LATER : 0) }))
        : []
    )
    .sort((a, b) => b.similarity - a.similarity)
    .map(({ other }) => other);
  return shuffle(pickDifferent(word, ranked, SIMILAR)).slice(0, OPTIONS - 1);
};

/** The answers to choose from. Phrases come with other phrases that were met, and only then with the rest of the list. */
export const createListenOptions = (word: Word, dictionary: Dictionary, metIds: string[]): (Word & { speech?: string })[] => {
  const letter = dictionary.mode === 'letters' && dictionary.items.find(({ id }) => id === word.id);
  if (letter) return createLetterOptions(letter);
  if (dictionary.mode !== 'phrases') return shuffle([word, ...pickSimilar(word, dictionary.name)]);
  const met = shuffle(dictionary.items.filter(({ id }) => metIds.includes(id)));
  const rest = shuffle(dictionary.items.filter(({ id }) => !metIds.includes(id)));
  return shuffle([word, ...pickDifferent(word, [...met, ...rest], OPTIONS - 1)]);
};
