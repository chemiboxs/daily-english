import React from 'react';
import { LevelChoice, StudyLevel } from '../levels';
import { Segmented } from './Segmented';

interface LevelSwitchProps {
  /** Only the levels that have something here. */
  levels: readonly StudyLevel[];
  /** The level that is shown. */
  value: LevelChoice;
  /** The learner's own level, if another one is shown. */
  chosen?: LevelChoice;
  onChange: (level: LevelChoice) => void;
  /** The bar under a level, on the home screen. */
  getProgress?: (level: StudyLevel) => { done: number; total: number; share?: number };
}

const getHint = (value: LevelChoice, chosen: LevelChoice): string => {
  if (value === 'All') return 'All levels are shown.';
  return value === chosen ? `Tap ${value} again to show all levels.` : `Your level is ${chosen}. Tap ${value} to change it.`;
};

/** The chosen level, tapped again, is unselected: then everything is shown. With one level there is nothing to choose. */
export const LevelSwitch: React.FC<LevelSwitchProps> = ({ levels, value, chosen = value, onChange, getProgress }) =>
  levels.length > 1 ? (
    <div>
      <Segmented<LevelChoice>
        label="Level"
        value={value}
        onChange={level => onChange(level === value && level === chosen ? 'All' : level)}
        options={levels.map(level => ({ value: level, label: level, progress: getProgress?.(level) }))}
        isRaised
      />
      <p className="mt-1.5 text-[15px] text-muted">{getHint(value, chosen)}</p>
    </div>
  ) : null;

/** The chosen level, or the first one that has something here: a list of another level can be found with the search. */
export const pickLevel = (levels: readonly StudyLevel[], chosen: LevelChoice): LevelChoice =>
  chosen === 'All' || levels.includes(chosen) ? chosen : levels[0];
