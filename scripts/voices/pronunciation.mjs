import fs from 'node:fs';

// How to say words that the voice reads wrong. See VOICE-RECORDINGS.md for the steps.

/** Rules for the texts that are not published yet, if they are on this computer. */
const ownRules = new URL('../../src/withheld/pronunciation.mjs', import.meta.url);
const own = fs.existsSync(ownRules) ? await import(ownRules.href) : { SOUNDS: [] };

/**
 * The easy way: write the text for the voice as it sounds. The learner never sees this spelling.
 * Example: { find: /\bSpongeBob\b/g, say: 'Sponge Bob' }
 */
const RESPELL = [
  // Was read as "tee-tick-S"
  { find: /\bTs\b/g, say: 'tees' },
  // Without spaces around the dash the "I" is lost: "No—I can't" → "No, can't"
  { find: /(\p{L})—(?=I\b)/gu, say: '$1 — ' },
];

/** Sentences where "read" is in the past and sounds like "red". Add a new one here. */
const PAST_READ =
  /^(I read a book on the train|(have|has) you read|I read (the whole|the first|that|all|your|the book to)|Yesterday Dad read|She read|We read (three|a book about)|She put on her glasses and read|My (sister|brother|dad|mom|grandpa|grandma) read)|exciting that I read|(have|has|had|'ve|ever|never) read\b|red, read$/i;

/** "I" at the start of a sentence or after a comma. Without a stress both voices swallow it. */
const FIRST_I = /(^|[.!?,] |because )I /;

/**
 * The exact way: replace sounds in texts that contain `word`. Rules are applied from top to bottom.
 * - without `word`: in every text
 * - when / unless: only in (or never in) texts like this
 * - voice: only for American (a) or British (b) voices
 * - from / to: sounds in the phonetic alphabet, as `npm run voices -- --say "..."` prints them
 */
export const SOUNDS = [
  // "Close the door" has z, "a close friend" has s
  {
    word: 'close',
    unless: /\b(a|one|few|been|so|this|really|too|very) close\b|\bclose (to|by|behind|at hand|friends?)\b/i,
    from: /(kl[ˈˌ]?(?:oʊ|əʊ))s(?!t)/g,
    to: '$1z',
  },
  // "Use a pen" has z, "the use of a book" has s
  { word: 'use', unless: /\bthe use of\b/i, from: /(?<![a-zɹ])(j[ˈˌ]?uː)s(?![tf])/g, to: '$1z' },
  { word: 'live', from: /l([ˈˌ]?)aɪv(?!z)/g, to: 'l$1ɪv' },
  { word: 'lives', unless: /nine lives/i, from: /l([ˈˌ]?)aɪvz/g, to: 'l$1ɪvz' },
  { word: 'house', when: /which house/i, from: /(h[ˈˌ]?aʊ)z/g, to: '$1s' },
  { word: 'excuse', when: /excuse me|^excuse$/i, from: /(kskj[ˈˌ]?uː)s/g, to: '$1z' },
  { word: 'record', when: /let's record/i, from: /ɹˈɛkɚd/g, to: 'ɹᵻkˈoːɹd' },
  { word: 'record', when: /let's record/i, from: /ɹˈɛkɔːd/g, to: 'ɹɪkˈɔːd' },
  // The verb "tear", not the tears of someone who cries
  { word: 'tear', when: /^tear/i, from: /tˈɪɹ/g, to: 'tˈɛɹ' },
  { word: 'tear', when: /^tear/i, from: /tˈiə/g, to: 'tˈeə' },
  { word: 'read', when: PAST_READ, from: /ɹ([ˈˌ]?)iːd(?!ɪ)/g, to: 'ɹ$1ɛd' },
  {
    word: 'read',
    unless: new RegExp(`${PAST_READ.source}|\\bred\\b|^read, read, read$`, 'i'),
    from: /(?<![bpθ])ɹ([ˈˌ]?)ɛd(?![iɪ])/g,
    to: 'ɹ$1iːd',
  },
  { word: 'read', when: /^read, read, read$/i, from: /^.*$/s, to: 'ɹˈiːd, ɹˈɛd, ɹˈɛd.' },
  // As in Ukrainian, not as in Russian: "КИ-йів", "Львів"
  { word: 'kyiv', from: /kj[ˈˌ]?ɪv/g, to: 'kˈɪjiv' },
  { word: 'lviv', from: /[ˈˌ]?ɛlv[ˈˌ]?aɪv/g, to: 'lvˈiv' },
  // American "shone" sounds like "bone", British like "gone"
  { word: 'shone', voice: 'a', from: /ʃ([ˈˌ]?)ɑːn/g, to: 'ʃ$1oʊn' },
  // Emma said it like "gone". Dictionaries give the sound of "sun" first
  { word: 'none', voice: 'b', from: /n([ˈˌ]?)ɒn/g, to: 'n$1ʌn' },
  { word: 'cupboard', voice: 'a', from: /kˈʌbəd/g, to: 'kˈʌbɚd' },
  { word: 'cupboards', voice: 'a', from: /kˈʌbəd/g, to: 'kˈʌbɚd' },
  // Without stress Emma swallows the "I": "Oh no, have burned the cookies"
  { word: 'burned the cookies', voice: 'b', from: /, aɪ /g, to: ', ˈaɪ ' },
  { word: 'I put on my new shoes', voice: 'b', from: /^aɪ /g, to: 'ˈaɪ ' },
  { word: 'I always take this for a little trip', voice: 'a', from: /^([“"]?)aɪ /g, to: '$1ˌaɪ ' },
  { word: 'I got a present from my aunt', voice: 'b', from: /^aɪ /g, to: 'ˈaɪ ' },
  { word: 'I have not killed', from: /^aɪ /g, to: 'ˈaɪ ' },
  { word: 'I will be late', voice: 'a', from: / aɪ wɪl /g, to: ' ˈaɪ wɪl ' },
  { word: 'I will have to ask them', voice: 'a', from: /^aɪ /g, to: 'ˈaɪ ' },
  { word: "I can't do it, because I am too far away", voice: 'a', from: /^aɪ /g, to: 'ˈaɪ ' },
  { word: 'I will give you new boots', voice: 'b', from: /^aɪ /g, to: 'ˈaɪ ' },
  // Heart stopped between "that" and "it"
  { when: /found that it led|first thought was that it/, voice: 'a', from: /ðˌɐɾɪt/g, to: 'ðæt ɪt' },
  { word: 'How many miles have I fallen', voice: 'a', from: / aɪ f/g, to: ' ˈaɪ f' },
  { word: 'I wonder if I shall fall', voice: 'a', from: /ɪf aɪʃˌɐl/g, to: 'ɪf ˈaɪ ʃˌæl' },
  { word: 'I wonder if I shall fall', voice: 'b', from: /ɪf aɪʃˌal/g, to: 'ˌɪf ˌaɪ ʃˌal' },
  { word: "how many miles I've fallen", voice: 'b', from: / aɪv /g, to: ' ˈaɪv ' },
  { word: 'thousand miles down, I think', voice: 'b', from: / aɪ θ/g, to: ' ˈaɪ θ' },
  { word: 'I should think', when: /to-night, I should think/i, voice: 'b', from: / aɪ ʃ/g, to: ' ˈaɪ ʃ' },
  { word: "Dinah'll", voice: 'b', from: /dˈaɪnəɹəl/g, to: 'dˈaɪnə wɪl' },
  { word: "shan't", voice: 'a', from: /ʃ[ˈˌ]?ɑːnt/g, to: 'ʃˈænt' },
  // The Time Machine: both voices swallowed the first "I" in most of these ("Pushed the first one")
  {
    word: 'I',
    when: /^I (checked everything again|pushed the first one|gave it a last|took the (starting )?lever|seemed to reel|drew a breath|saw (trees|big build|huge build|the sun hop|the garden and)|stopped the machine|stood up and looked|pointed (at my machine|to the Time)|wanted to tell them about|ran down the hill|looked (everywhere, but I could not|at the lawn)|went into the water|caught the poor|lit a match|put out my hand|turned with my heart)/,
    from: /^aɪ /g,
    to: 'ˈaɪ ',
  },
  { word: 'said I stoutly', from: / aɪ st/g, to: ' ˈaɪ st' },
  { word: 'I gave a cry of surprise', from: /([.] )aɪ /g, to: '$1ˈaɪ ' },
  { word: 'I came from the past to see you', voice: 'b', from: /^([“"]?)aɪ /g, to: '$1ˈaɪ ' },
  ...own.SOUNDS,
  // With a falling end no version was good. Also in SLOWER
  { when: /^(age|end|makes|booked|giraffe|cows|tops)$/i, voice: 'a', from: /\.$/g, to: ',' },
  { when: /^giraffe$/i, voice: 'a', from: /dʒᵻɹ/g, to: 'dʒəɹ' },
  // Sounds like "thanks"
  { when: /^banks$/i, voice: 'a', from: /bˈæ/g, to: 'bbˈæ' },
  // Was read as "akets", and with the right sounds as "axe"
  { when: /^acts$/i, voice: 'a', from: /ˈækˈ?ts/g, to: 'ˈæk ts' },
  // Also in SLOWER: no usual version was good
  { when: /^Fish swim over the water\.$/, voice: 'a', from: /ˌoʊvɚ ðə wˈɔːɾɚ\.?/g, to: 'ˈoʊvɚ ðə wˈɔːɾɚ,' },
  { when: /^Good friends share with each other\.$/, voice: 'a', from: /ˈiːtʃ ˈʌðɚ\.?/g, to: 'ˌiːtʃ ˈʌðɚ,' },
  { word: 'I want to win', when: /^I want to win!$/, voice: 'b', from: /^aɪ /g, to: 'ˈaɪ ' },
  // Without stress the "I" was lost in these sentences of Grammar
  {
    when: /^(I (like music|have an apple|wake up at seven|agreed with him|have a blood test tomorrow|have a cat and a dog|have a small room|go to work by bus|like dogs\. They are smart|cooked dinner)|Now I understand what you mean|No, I don't drink coffee\. I like tea)\.$/,
    voice: 'a',
    from: /(^|\. |nˈaʊ )aɪ (?!dˈoʊnt)/g,
    to: '$1ˈaɪ ',
  },
  {
    when: /^(I (bought some bread|agreed with him|got up and went into the kitchen|cooked dinner|have a blood test tomorrow|was cooking when I burned my hand|bought a bike\. The bike is red|have a cat and a dog|get up early in the morning|got a bike for my birthday|go to work by bus)|Now I understand what you mean)\.$/,
    voice: 'b',
    from: /(^|nˈaʊ |wˌ?ɛn )aɪ /g,
    to: '$1ˈaɪ ',
  },
  { when: /^No, I am not at home\. I am at work\.$/, voice: 'b', from: /aɪɐm/g, to: 'ˈaɪ am' },
  // Chosen by ear among several versions: a stressed "I", a clear "t" in "Italy", "this" that does not turn "beach" into "speech"
  { word: 'bought this hat in Italy', voice: 'a', from: /^aɪ (.*)ˈɪɾəli/g, to: 'ˈaɪ $1ˈɪtᵊli' },
  { word: 'allowed on this beach', voice: 'a', from: /^dˈɑːɡz ˌɑːɹnt (.*) ðɪs /g, to: 'dˈɔːɡz ˈɑːɹənt $1 ðˌɪs ' },
  { word: 'thirteen out of fifteen', voice: 'a', from: /^aɪ /g, to: 'ˈaɪ ' },
  { word: 'I hate it when that happens', voice: 'b', from: /^aɪ (.*) wɛn ðat (.*)!$/g, to: 'ˈaɪ $1 wˌɛn ðˌat $2.' },
  { word: 'has lost her tooth', voice: 'b', from: / hɐz /g, to: ' hˌaz ' },
  { word: "I'd think twice about buying a used phone", voice: 'a', from: /^aɪd /g, to: 'ˈaɪdd ' },
  { word: "I would help you, but I'm busy", voice: 'a', from: /^aɪ wʊd /g, to: 'ˈaɪ wˌʊd ' },
  { word: 'I knew you would come', voice: 'b', from: /^aɪ (.*)!$/g, to: 'ˈaɪ $1.' },
  { word: 'We walked home by the light of the moon', voice: 'b', from: /^wiː (.*) ɒvðə /g, to: 'wˈiː $1 ɒv ðə ' },
  { word: 'We made a snowman', voice: 'b', from: /mˌeɪd ɐ snˈəʊmən/g, to: 'mˈeɪd ɐ snˈəʊmˌan' },
  // The letter, not "a"
  { word: 'A or B', from: /ɐ ([ˈˌ]?[ɔo]ː?ɹ? bˈiː)/g, to: 'ˈeɪ $1' },
  // The letters, chosen by ear
  { word: 'P', when: /^P$/, voice: 'b', from: /iː/g, to: 'iːː' },
  { word: 'E', when: /^E$/, voice: 'b', from: /iː/g, to: 'iːː' },
  // The usual D sounds like T. Heart says "Eddie" with other signs, see `softenStart`
  { word: 'D', when: /^D$/, voice: 'b', from: /dˈiː/g, to: 'ddˈiː' },
  // M and N differ most when the mouth opens again, so a very short sound follows (`cutRelease`). A longer hum did not help
  { when: /^M$/, voice: 'b', from: /ˈɛm/g, to: 'ˈɛmᵊ' },
  // With a falling end this M is hoarse
  { when: /^M$/, voice: 'a', from: /ˈɛm\.?/g, to: 'ˈɛmᵊ,' },
  { when: /^N$/, voice: 'a', from: /ˈɛn/g, to: 'ˈɛnnn' },
  // The voices' own sign for "oy". With the two usual signs, "toy" sounds like "tie" (Heart) and "coin" like "coined" (Emma)
  { from: /ɔɪ/g, to: 'Y' },
  // Alone, "fourteen" is stressed at the end
  ...['thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'].map(word => ({
    word,
    when: new RegExp(`^${word}$`, 'i'),
    from: /ˈ(.*?)tˌ?iːn/g,
    to: 'ˌ$1tˈiːn',
  })),
  // For all new texts. It stays last: the rules above expect the sound without a stress
  { when: FIRST_I, from: /(^|[.!?,] |bɪkˈ[ʌɒ]z )aɪ(?=[ ɐ])/g, to: '$1ˈaɪ' },
  { when: FIRST_I, voice: 'a', from: /ˈaɪɐm/g, to: 'ˈaɪ æm' },
  { when: FIRST_I, voice: 'b', from: /ˈaɪɐm/g, to: 'ˈaɪ am' },
];

/** Texts that are too short or unclear. The voice itself speaks slower: a stretched recording sounds hoarse. */
const SLOWER = [
  { when: /^M$/, voice: 'a', speed: 0.55 },
  { when: /^M$/, voice: 'b', speed: 0.7 },
  { when: /^N$/, voice: 'b', speed: 0.75 },
  { when: /^age$/i, voice: 'a', speed: 0.75 },
  { when: /^(end|makes|booked|giraffe|cows)$/i, voice: 'a', speed: 0.85 },
  { when: /I wonder if I shall fall right through/, voice: 'b', speed: 0.9 },
  { when: /^(Fish swim over the water|Good friends share with each other)\.$/, voice: 'a', speed: 0.9 },
];
export const getSpeed = (text, voice) => SLOWER.find(({ when, voice: only }) => when.test(text) && voice.startsWith(only))?.speed ?? 1;

const plain = text => text.replace(/’/g, "'");

/** True if the text contains the word or phrase as whole words. */
export const hasWord = (text, word) => {
  const safe = plain(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![a-z'])${safe}(?![a-z'])`, 'i').test(plain(text));
};

export const respell = text => RESPELL.reduce((result, { find, say }) => result.replace(find, say), text);

export const correctSounds = (text, sounds, voice = '') =>
  SOUNDS.reduce((result, { word, voice: only, when, unless, from, to }) => {
    const applies =
      (!word || hasWord(text, word)) && (!only || voice.startsWith(only)) && (!when || when.test(plain(text))) && !(unless && unless.test(plain(text)));
    return applies ? result.replace(from, to) : result;
  }, sounds);

/**
 * The signs Kokoro was trained with: one sign for "ay" or "ch", no length marks in American English. kokoro-js sends the
 * two usual signs instead. The table is the official one (EspeakFallback in github.com/hexgrad/misaki). The rules above and
 * the measurements use the usual signs, so this is the last step.
 */
export const toVoiceSigns = (sounds, voice) => {
  const replace = (text, pairs) => pairs.reduce((result, [from, to]) => result.replaceAll(from, to), text);
  const both = [
    ['ʔˌn\u0329', 'tᵊn'], ['ʔn\u0329', 'tᵊn'], ['aɪ', 'I'], ['aʊ', 'W'], ['dʒ', 'ʤ'], ['tʃ', 'ʧ'], ['ɔɪ', 'Y'], ['eɪ', 'A'],
  ];
  const british = [['eə', 'ɛː'], ['iə', 'ɪə'], ['əʊ', 'Q']];
  const american = [['oʊ', 'O'], ['ɜːɹ', 'ɜɹ'], ['ɜː', 'ɜɹ'], ['ɪə', 'iə'], ['ː', '']];
  const last = [['ɚ', 'əɹ'], ['ɐ', 'ə'], ['e', 'A'], ['o', 'ɔ'], ['ɾ', 'T'], ['ʔ', 't']];
  const result = replace(replace(sounds, both), voice.startsWith('b') ? british : american);
  return replace(result.replace(/(\S)\u0329/gu, 'ᵊ$1'), last);
};
