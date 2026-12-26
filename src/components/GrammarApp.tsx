import React, { useState } from 'react';
import { GrammarTab, countLevels, getNextLevel, isLevelDone, loadGrammarTab, loadGrammar, saveGrammarTab } from '../progress/grammar';
import { GRAMMAR_EXERCISES, GRAMMAR_LEVELS, GrammarExercise, getExercises, getLevelCount, getTopicsAfter } from '../grammar';
import { SectionId } from '../sections';
import { Topic } from '../types/grammar';
import { Button } from './Button';
import { Icon } from './Icon';
import { PracticeFrame } from './PracticeFrame';
import { Segmented } from './Segmented';
import { GrammarExplanation } from './GrammarExplanation';
import { GrammarRound } from './GrammarRound';

interface GrammarAppProps {
  topic: Topic;
  onOpenTopic: (id: string) => void;
  onOpenSection: (id: SectionId) => void;
  onClose: () => void;
}

const getLabel = (exercise: GrammarExercise): string => GRAMMAR_EXERCISES.find(({ value }) => value === exercise)!.label;

/** The first level that is not finished, or the first one. */
const pickLevel = (id: string, tab: GrammarTab): number =>
  tab === 'explanation' ? 0 : Math.max(0, GRAMMAR_LEVELS.findIndex((_, level) => !isLevelDone(id, tab, level)));

/** One topic: its explanation, and its exercises with three levels each. */
export const GrammarApp: React.FC<GrammarAppProps> = ({ topic, onOpenTopic, onOpenSection, onClose }) => {
  const { id } = topic;
  const [place, setPlace] = useState(() => {
    const tab = loadGrammarTab(topic);
    return { tab, level: pickLevel(id, tab) };
  });
  const [progress, setProgress] = useState(loadGrammar);
  const { tab, level } = place;
  const open = (next: GrammarTab, nextLevel = pickLevel(id, next)) => {
    saveGrammarTab(id, next);
    setPlace({ tab: next, level: nextLevel });
    document.getElementById('root')?.scrollTo(0, 0);
  };
  const tabs = [
    { value: 'explanation' as const, label: 'Explanation' },
    ...getExercises(topic).map(({ value, label }) => ({
      value,
      label,
      progress: { done: GRAMMAR_LEVELS.filter((_, i) => isLevelDone(id, value, i, progress)).length, total: GRAMMAR_LEVELS.length },
    })),
  ];

  const getNextStep = () => {
    if (tab === 'explanation') return undefined;
    const next = getNextLevel(topic, tab, level);
    if (next) {
      const name = next.exercise === tab ? GRAMMAR_LEVELS[next.level] : getLabel(next.exercise);
      return (
        <Button takesEnter onClick={() => open(next.exercise, next.level)}>
          Next: {name}
        </Button>
      );
    }
    const other = getTopicsAfter(topic).find(item => countLevels(item.id, progress) < getLevelCount(item));
    return (
      <Button takesEnter onClick={() => (other ? onOpenTopic(other.id) : onClose())}>
        {other ? `Next: ${other.title}` : 'Back to Grammar'}
      </Button>
    );
  };

  return (
    <PracticeFrame>
      <div className="mb-4 typing:hidden">
        <Segmented label="Exercise" value={tab} onChange={value => open(value)} options={tabs} isRaised />
      </div>
      {tab === 'explanation' ? (
        <GrammarExplanation topic={topic} onOpenTopic={onOpenTopic} onOpenSection={onOpenSection}>
          <Button takesEnter onClick={() => open('sort')}>Next: Sort</Button>
        </GrammarExplanation>
      ) : (
        <>
          <div role="group" aria-label="Step" className="mb-4 flex gap-1 typing:hidden">
            {GRAMMAR_LEVELS.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={i === level}
                onClick={() => open(tab, i)}
                className={`flex min-h-11 items-center gap-1 border-b-[3px] px-2.5 text-[16px] font-bold ${
                  i === level ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {i + 1}. {name}
                {isLevelDone(id, tab, i, progress) && (
                  <span className="text-ok-ink">
                    <Icon name="check" size={18} />
                    <span className="sr-only">done</span>
                  </span>
                )}
              </button>
            ))}
          </div>
          <GrammarRound key={`${tab} ${level}`} topic={topic} exercise={tab} level={level} nextStep={getNextStep()} onDone={() => setProgress(loadGrammar())} />
        </>
      )}
    </PracticeFrame>
  );
};
