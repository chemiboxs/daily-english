import React from 'react';
import { LevelChoice, STUDY_LEVELS } from '../levels';
import { countLevels, countTopics, loadGrammar } from '../progress/grammar';
import { canMixGrammar, countMissingTopics, getMixedTopics } from '../progress/mixedGrammar';
import { countOf } from '../sections';
import { getLevelCount, getTopics } from '../grammar';
import { Topic } from '../types/grammar';
import { WORD_TYPES_ID, WORD_TYPE_STEPS } from '../wordTypes';
import { Icon } from './Icon';
import { LevelSwitch, pickLevel } from './LevelSwitch';
import { ProgressLine } from './ProgressLine';
import { GrammarTimeline } from './GrammarTimeline';

const LEVELS = STUDY_LEVELS.filter(level => getTopics(level).length > 0);

/** The groups in the order of the topics. Only "Tenses" has parts: present, past and future. */
const getGroups = (all: Topic[]) =>
  [...new Set(all.map(({ group }) => group))].map(group => {
    const topics = all.filter(topic => topic.group === group);
    const parts = [...new Set(topics.map(({ part }) => part))].map(part => ({ part, topics: topics.filter(topic => topic.part === part) }));
    return { group, parts };
  });

export const TopicLink: React.FC<{ topic: Topic; isCurrent?: boolean; onOpen: () => void }> = ({ topic, isCurrent = false, onOpen }) => {
  const done = countLevels(topic.id);
  const total = getLevelCount(topic);
  const { line } = topic.explanation;
  return (
    <button
      type="button"
      aria-current={isCurrent || undefined}
      onClick={onOpen}
      className={`flex min-h-12 w-full items-center gap-4 rounded-[10px] px-3 py-2.5 text-left hover:bg-accent/10 ${isCurrent ? 'bg-accent/10' : ''}`}
    >
      <span className="hidden w-[116px] shrink-0 md:block">
        {line ? (
          <GrammarTimeline line={line} isSmall />
        ) : (
          <span aria-hidden="true" className="flex flex-wrap gap-1.5">
            {topic.badge?.map(word => (
              <span key={word} className="rounded-md bg-finger-left px-2 text-[15px] font-bold">
                {word}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] font-bold leading-tight">{topic.title}</span>
        <span className="text-[15px] text-muted">{topic.example}</span>
      </span>
      <span className="flex w-[132px] shrink-0 flex-col items-end gap-1 whitespace-nowrap text-[15px] text-muted">
        <span className="flex items-center gap-1">
          {done === total && (
            <span className="text-ok-ink">
              <Icon name="check" size={18} />
            </span>
          )}
          {done} of {total} steps
        </span>
        <ProgressLine done={done} total={total} label="steps done" />
      </span>
    </button>
  );
};

/** Questions from all topics that were begun. */
const MixedCard: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const topics = getMixedTopics();
  if (!canMixGrammar(topics)) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-line px-5 py-3.5">
        <h2 className="text-[19px] font-bold leading-tight">Mixed practice</h2>
        <p className="mt-1 text-[15px] text-muted">
          Finish a step of Choose in {countMissingTopics(topics) === 1 ? 'one more topic' : 'two topics'}, and it opens.
        </p>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-bar px-5 py-4 text-left text-on-bar hover:brightness-110"
    >
      <span className="min-w-0">
        <span className="block text-[22px] font-bold leading-tight">Mixed practice</span>
        <span className="mt-1 block text-[15px]">10 questions from {countOf(topics.length, 'topic')}</span>
      </span>
      <Icon name="next" size={28} />
    </button>
  );
};

/** The same at every level: the word cards use these names everywhere. */
const WordTypesCard: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const done = countLevels(WORD_TYPES_ID);
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-line bg-surface px-5 py-3.5 text-left hover:border-accent">
      <span className="min-w-0">
        <span className="block text-[19px] font-bold leading-tight">Word types</span>
        <span className="mt-1 block text-[15px] text-muted">Noun, verb, pronoun: what they mean</span>
      </span>
      <span className="flex w-[116px] shrink-0 flex-col items-end gap-1 whitespace-nowrap text-[15px] text-muted">
        {done} of {WORD_TYPE_STEPS} steps
        <ProgressLine done={done} total={WORD_TYPE_STEPS} label="steps done" />
      </span>
    </button>
  );
};

interface GrammarScreenProps {
  /** Only its topics are shown: the chosen level, or the one of the topic that was opened. */
  level: LevelChoice;
  chosenLevel: LevelChoice;
  onLevel: (level: LevelChoice) => void;
  currentId?: string;
  onOpen: (id: string) => void;
  onOpenMixed: () => void;
  onOpenWordTypes: () => void;
}

/** The topics of a level, or all of them, with the finished steps of each. Mixed practice has the topics of all levels. */
export const GrammarScreen: React.FC<GrammarScreenProps> = ({ level: wanted, chosenLevel, onLevel, currentId, onOpen, onOpenMixed, onOpenWordTypes }) => {
  const level = pickLevel(LEVELS, wanted);
  const all = getTopics(level);
  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-3 px-5 pb-8 pt-5 md:px-7 md:pt-8">
      <MixedCard onOpen={onOpenMixed} />
      <WordTypesCard onOpen={onOpenWordTypes} />
      <LevelSwitch levels={LEVELS} value={level} chosen={chosenLevel} onChange={onLevel} />
      <p className="text-[15px] font-medium text-muted">
        {countTopics(loadGrammar(), all)} of {countOf(all.length, 'topic')} done
      </p>
      {getGroups(all).map(({ group, parts }) => (
        <section key={group}>
          <h2 className="mb-1.5 text-[17px] font-bold">{group}</h2>
          <div className="divide-y-2 divide-line rounded-2xl border-2 border-line bg-surface">
            {parts.map(({ part, topics }) => (
              <div key={part ?? group} className="p-1">
                {part && <h3 className="px-3 pt-2 text-[15px] font-bold text-muted">{part}</h3>}
                {topics.map(topic => (
                  <TopicLink key={topic.id} topic={topic} isCurrent={topic.id === currentId} onOpen={() => onOpen(topic.id)} />
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
};
