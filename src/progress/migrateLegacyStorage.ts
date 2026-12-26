import { Dictionary } from '../dictionaries';
import { readStorage, writeStorage } from '../utils/storage';
import { loadProgress, markLearned, saveProgress } from './progress';

/**
 * Before December 2026 progress was stored under a key made of all word ids, so every added word started a new,
 * empty record and left the old one behind. This merges all of those records into the new format once.
 * The old records are only read, never deleted.
 */
const MIGRATED_KEY = 'legacyMigrated';

const FORMATS = [
  { irregular: false, data: 'vocabulary_data_', learned: 'learnedWords' },
  { irregular: true, data: 'irrverb_data_', learned: 'learnedVerbs' },
];

const readJson = (key: string): Record<string, unknown> => {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
};

export const migrateLegacyStorage = (dictionaries: Dictionary[]): void => {
  if (readStorage(MIGRATED_KEY)) return;

  let legacyKeys: string[];
  try {
    legacyKeys = Object.keys(localStorage);
  } catch {
    return; // storage is blocked, so there is nothing to migrate
  }

  // Ids were reused over time, so an old entry counts only if its English or Ukrainian text also still matches
  const owners = new Map<string, string>();
  for (const dictionary of dictionaries) {
    if (dictionary.mode === 'mixups' || dictionary.mode === 'talk' || dictionary.mode === 'prepositions' || dictionary.mode === 'letters' || dictionary.mode === 'shadowing') continue; // did not exist then
    const kind = dictionary.mode === 'irregular';
    for (const item of dictionary.items) {
      const english = 'base' in item ? item.base : item.english;
      owners.set(`${kind}|${item.id}|en|${english}`, dictionary.name);
      owners.set(`${kind}|${item.id}|uk|${item.ukrainian}`, dictionary.name);
    }
  }

  for (const format of FORMATS) {
    const dataKeys = legacyKeys.filter(key => key.startsWith(format.data));
    for (const key of dataKeys) {
      const entries = readJson(key)[format.learned];
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        const english = entry?.english ?? entry?.base;
        const owner =
          owners.get(`${format.irregular}|${entry?.id}|en|${english}`) ??
          owners.get(`${format.irregular}|${entry?.id}|uk|${entry?.ukrainian}`);
        if (owner) saveProgress(owner, markLearned(loadProgress(owner), entry.id));
      }
    }
  }

  const settings = [
    'mode',
    'selectedDictionary_words',
    'selectedDictionary_phrases',
    'selectedDictionary_irregular',
    'speech.selectedVoiceURI',
  ];
  for (const key of settings) {
    const value = legacyKeys.includes(key) ? localStorage.getItem(key) : null;
    if (value !== null) writeStorage(key, value);
  }

  writeStorage(MIGRATED_KEY, '1');
};
