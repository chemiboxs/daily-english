import React, { useState } from 'react';
import { EntryContext } from '../context/EntryContext';
import { Dictionary } from '../dictionaries';
import { LevelChoice } from '../levels';
import { EntryState } from '../progress/exercises';
import { AGAIN_LIMIT, ReviewItem } from '../progress/review';
import { collectTopics, countTopicWords, getTopicLevels, getTopicPractice } from '../topicWords';
import type { WordTopicId } from '../wordTopics';
import { Button } from './Button';
import { LevelSwitch, pickLevel } from './LevelSwitch';
import { ListGroup } from './ListGroup';
import { ListRow } from './ListRow';

const STATES: Record<EntryState, string> = { new: '', learning: 'Learning', learned: 'Learned', known: 'Known' };

/** Kept while the app is open: the learner comes back from a list to the same open groups. */
let lastOpen: { topic: string; titles: string[] } | undefined;

interface TopicWordsProps {
  id: WordTopicId;
  level: LevelChoice;
  chosenLevel: LevelChoice;
  onLevel: (level: LevelChoice) => void;
  onOpenList: (list: Dictionary, word?: string) => void;
  onPractice: (items: ReviewItem[]) => void;
  /** A word was chosen to learn. */
  onChange: () => void;
}

/** The words and phrases about one topic, from all sections. */
export const TopicWords: React.FC<TopicWordsProps> = ({ id, level: wanted, chosenLevel, onLevel, onOpenList, onPractice, onChange }) => {
  const levels = getTopicLevels(id);
  const level = pickLevel(levels, wanted);
  const groups = collectTopics(level).get(id) ?? [];
  const [open, setOpen] = useState(() => (lastOpen?.topic === id ? lastOpen.titles : groups.slice(0, 1).map(({ title }) => title)));
  const toggle = (title: string) => {
    const titles = open.includes(title) ? open.filter(other => other !== title) : [...open, title];
    lastOpen = { topic: id, titles };
    setOpen(titles);
  };
  const describe = ({ done, total }: ReturnType<typeof countTopicWords>) => `${done} of ${total} done`;
  const practice = getTopicPractice(groups);
  const size = Math.min(practice.length, AGAIN_LIMIT);

  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-3 px-5 pb-8 pt-5 md:px-7 md:pt-8">
      <LevelSwitch levels={levels} value={level} chosen={chosenLevel} onChange={onLevel} />
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-[15px] font-medium text-muted">{describe(countTopicWords(groups))}</p>
        {size > 0 ? (
          <Button onClick={() => onPractice(practice)}>Practice {size}</Button>
        ) : (
          <p className="text-[15px] text-muted">To practice here, open a word and tap “Learn it”.</p>
        )}
      </div>
      {groups.map(({ title, words }) => (
        <ListGroup key={title} name={title} count={describe(countTopicWords([{ title, words }]))} isOpen={open.includes(title)} onToggle={() => toggle(title)}>
          <ul>
            {words.map(({ dictionary, word, state }) => (
              <EntryContext.Provider key={`${dictionary.mode}:${word.id}`} value={`${dictionary.mode}:${word.id}`}>
                <ListRow entry={{ ...word, list: dictionary.name }} state={STATES[state]} onOpenList={onOpenList} onChange={onChange} />
              </EntryContext.Provider>
            ))}
          </ul>
        </ListGroup>
      ))}
    </main>
  );
};
