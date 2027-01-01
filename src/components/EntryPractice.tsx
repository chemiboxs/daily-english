import React from 'react';
import { EntryContext } from '../context/EntryContext';
import { Dictionary } from '../dictionaries';
import { gameKey } from '../progress/savedRound';
import { PracticeActions } from '../progress/usePractice';
import { getNoun } from '../sections';
import { Exercise, SentenceMode } from '../settings';
import { BuildApp } from './BuildApp';
import { IrregularVerbApp } from './IrregularVerbApp';
import { MeaningReview } from './MeaningReview';
import { MixUpApp } from './MixUpApp';
import { PrepositionApp } from './PrepositionApp';
import { TalkApp } from './TalkApp';
import { VerbChoiceApp } from './VerbChoiceApp';
import { VocabularyApp } from './VocabularyApp';

interface EntryPracticeProps {
  dictionary: Dictionary;
  id: string | null;
  practice: PracticeActions;
  sentenceMode: SentenceMode;
  /** Missing in reviews and in Daily mix: there everything is written. */
  exercise?: Exercise;
  isReview?: boolean;
  asksMeaning?: boolean;
  onRight?: (isRight: boolean) => void;
}

const renderEntry = ({ dictionary, id, practice, sentenceMode, exercise, isReview = false, asksMeaning = false, onRight }: EntryPracticeProps) => {
  // A review goes through many lists; with one key the input stays, and so does the keyboard on phones
  const shownMode = isReview && sentenceMode === 'full' ? 'gap' : sentenceMode;
  // Another mode begins afresh: an answer that was copied must not count after a change to the gap
  const key = `${isReview ? 'review' : dictionary.name} ${shownMode === 'full'}`;
  const props = { practice, sentenceMode: shownMode, onRight, taskKey: isReview ? undefined : gameKey('type', dictionary.name) };
  if (dictionary.mode === 'irregular') {
    const verb = dictionary.items.find(item => item.id === id);
    if (verb && exercise === 'choose') return <VerbChoiceApp key={`${dictionary.name} choose`} verb={verb} practice={practice} taskKey={gameKey('choose', dictionary.name)} onRight={onRight} />;
    return verb && <IrregularVerbApp key={key} {...props} verb={verb} />;
  }
  if (dictionary.mode === 'mixups') {
    const group = dictionary.items.find(item => item.id === id);
    return group && <MixUpApp key={key} group={group} practice={practice} isReview={isReview} />;
  }
  if (dictionary.mode === 'prepositions') {
    const group = dictionary.items.find(item => item.id === id);
    return group && <PrepositionApp key={key} group={group} practice={practice} isReview={isReview} />;
  }
  if (dictionary.mode === 'talk') {
    const set = dictionary.items.find(item => item.id === id);
    return set && <TalkApp key={key} set={set} practice={practice} isReview={isReview} />;
  }
  if (dictionary.mode === 'letters' || dictionary.mode === 'shadowing') return undefined;
  const word = dictionary.items.find(item => item.id === id);
  if (asksMeaning && word?.meaning) {
    return <MeaningReview key={word.id} word={{ ...word, meaning: word.meaning }} practice={practice} />;
  }
  if (word && exercise === 'build') return <BuildApp key={`${dictionary.name} build`} word={word} practice={practice} taskKey={gameKey('build', dictionary.name)} onRight={onRight} />;
  return word && <VocabularyApp key={key} {...props} word={word} itemName={getNoun(dictionary)} />;
};

/** The current word, phrase, verb or group. Listening is counted for it. */
export const EntryPractice: React.FC<EntryPracticeProps> = props => (
  <EntryContext.Provider value={props.id === null ? undefined : `${props.dictionary.mode}:${props.id}`}>{renderEntry(props)}</EntryContext.Provider>
);
