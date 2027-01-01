/** The levels the learner chooses from, from easy to hard. "Start" is below A1: the letters and the first words. */
export const STUDY_LEVELS = ['Start', 'A1', 'A2', 'B1', 'B2', 'C1'] as const;
export type StudyLevel = (typeof STUDY_LEVELS)[number];
/** "All": no level is selected, and everything is shown. */
export type LevelChoice = StudyLevel | 'All';

/** Negative if the first level is easier. */
export const compareLevels = (a: StudyLevel, b: StudyLevel): number => STUDY_LEVELS.indexOf(a) - STUDY_LEVELS.indexOf(b);

/** The order in which other levels are offered: the same one, the harder ones, the easier ones. */
export const rankFrom = (own: StudyLevel, other: StudyLevel): number => (compareLevels(other, own) + STUDY_LEVELS.length) % STUDY_LEVELS.length;
