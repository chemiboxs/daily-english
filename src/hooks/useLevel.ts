import { useEffect, useState } from 'react';
import { LevelChoice, StudyLevel } from '../levels';
import { loadLevel, saveLevel } from '../progress/level';
import { onStorageChange } from '../utils/storage';

/** The chosen level and the one on the screen. `getOpened` is the level of the list or topic that was open when the page was loaded. */
export const useLevel = (getOpened: () => StudyLevel | undefined) => {
  /** Undefined until a new learner has answered the question. */
  const [chosenLevel, setChosenLevel] = useState(loadLevel);
  const level = chosenLevel ?? 'A1';
  // It was changed in another tab
  useEffect(() => onStorageChange('studyLevel', () => setChosenLevel(loadLevel())), []);
  /** The level of the list or topic opened last: "Back" shows it there, and the chosen level stays. */
  const [openedLevel, setOpenedLevel] = useState(getOpened);

  return {
    chosenLevel,
    level,
    shownLevel: level === 'All' ? level : openedLevel ?? level,
    setLevel: (value: LevelChoice) => {
      setChosenLevel(value);
      saveLevel(value);
      setOpenedLevel(undefined);
    },
    setOpenedLevel,
    /** A progress file may have brought a level, if none was chosen here. */
    reloadLevel: () => setChosenLevel(chosenLevel ?? loadLevel()),
  };
};
