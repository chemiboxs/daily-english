import React from 'react';
import { Dictionary, dictionaries } from '../dictionaries';
import { getShortTitle, GRAMMAR } from '../grammar';
import { getPath, joinPath } from '../sections';

const Path: React.FC<{ before: string; path: string[]; onOpen: () => void }> = ({ before, path, onOpen }) => (
  <p className="text-[15px]">
    {before}{' '}
    <button type="button" onClick={onOpen} className="min-h-9 rounded text-left font-semibold text-accent hover:underline">
      {joinPath(path)}
    </button>
  </p>
);

/** The way to a topic of Grammar, which opens it. */
export const TopicPath: React.FC<{ id: string; onOpen: (id: string) => void }> = ({ id, onOpen }) => {
  const topic = GRAMMAR.find(other => other.id === id);
  return topic ? <Path before="From:" path={['Grammar', getShortTitle(topic.title)]} onOpen={() => onOpen(id)} /> : null;
};

interface SourcePathProps {
  /** Name of the list. */
  list: string;
  /** The entry with the sentence. */
  word?: string;
  /** The sentence is a false statement, for "True or false". */
  isFalse?: boolean;
  onOpen: (list: Dictionary, word?: string) => void;
  /** The word to show in the list, if it is not `word`. */
  target?: string;
}

/** The way to a list, which opens it. */
export const SourcePath: React.FC<SourcePathProps> = ({ list: name, word, isFalse = false, onOpen, target = word }) => {
  const list = dictionaries.find(dictionary => dictionary.name === name);
  if (!list) return null;
  const before = isFalse ? 'Not true! From:' : word ? `Example of “${word}”, from:` : 'From:';
  return <Path before={before} path={getPath(list)} onOpen={() => onOpen(list, target)} />;
};
