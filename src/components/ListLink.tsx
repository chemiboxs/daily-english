import React from 'react';
import { Dictionary } from '../dictionaries';
import { countRounds, countStates } from '../progress/exercises';
import { ProgressRow } from './ProgressRow';

interface ListLinkProps {
  dictionary: Dictionary;
  /** Where the list belongs, if it does not stand under that name. */
  place?: string;
  isCurrent?: boolean;
  onOpen: () => void;
}

/** A list to choose, with how much of it is learned or known. */
export const ListLink: React.FC<ListLinkProps> = ({ dictionary, place, isCurrent, onOpen }) => {
  const { learned, known } = countStates(dictionary);
  const isRounds = dictionary.mode === 'shadowing';
  // A text has three rounds instead of words
  const { done, total } = isRounds ? countRounds(dictionary) : { done: learned + known, total: dictionary.ids.length };
  return <ProgressRow title={dictionary.title} note={place} done={done} total={total} unit={isRounds ? 'rounds' : undefined} isCurrent={isCurrent} onOpen={onOpen} />;
};
