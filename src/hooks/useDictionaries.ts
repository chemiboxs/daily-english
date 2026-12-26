import { useState } from 'react';
import { Dictionary, getGroups } from '../dictionaries';
import { getNextList } from '../sections';
import { Mode } from '../types/vocabulary';
import { readStorage, writeStorage } from '../utils/storage';

const selectedKey = (mode: Mode) => `selectedDictionary_${mode}`;

const MODES: Mode[] = ['words', 'phrases', 'irregular', 'mixups', 'talk', 'prepositions', 'letters', 'shadowing'];

const loadMode = (): Mode => {
  const saved = readStorage('mode');
  return MODES.find(mode => mode === saved) ?? 'words';
};

/** The selected mode and dictionary. Each mode remembers its own dictionary. */
export const useDictionaries = () => {
  const [mode, setMode] = useState(loadMode);
  const [selected, setSelected] = useState(() => readStorage(selectedKey(mode)));

  const all = getGroups(mode).flatMap(group => group.dictionaries);
  const dictionary = all.find(d => d.name === selected) ?? (all[0] as Dictionary | undefined);

  const select = (newMode: Mode, name: string) => {
    setMode(newMode);
    setSelected(name);
    writeStorage('mode', newMode);
    writeStorage(selectedKey(newMode), name);
  };

  return {
    mode,
    /** Undefined only if a mode has no valid dictionary files. */
    dictionary,
    next: dictionary && getNextList(dictionary),
    select,
  };
};
