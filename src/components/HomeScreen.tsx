import React, { useRef } from 'react';
import { Dictionary } from '../dictionaries';
import { useShakeHint } from '../hooks/useShakeHint';
import { countRounds, countStates, loadDone } from '../progress/exercises';
import { LevelChoice, STUDY_LEVELS, compareLevels } from '../levels';
import { collectDifficult, countDifficult } from '../progress/difficult';
import { MIN_STARTED, MIX_SIZE, countForMix, isMixedToday } from '../progress/mix';
import { getTodaySummary } from '../progress/history';
import { countTopics, loadGrammar } from '../progress/grammar';
import { countParts, sumParts } from '../progress/level';
import { countTyped } from '../progress/typing';
import { DAILY_LIMIT, collectDue, countDue } from '../progress/review';
import { SECTIONS, SectionId, countLearned, countOf, getLevelLists, getPlace, isFinished } from '../sections';
import { getTopics } from '../grammar';
import { TYPING_TEXTS, hasKeyboard } from '../typing';
import { pickVisibleTile } from '../utils/visibleTile';
import { BackupReminder } from './BackupReminder';
import { Icon } from './Icon';
import { LevelSwitch } from './LevelSwitch';
import { Peeker } from './Peeker';
import { ProgressLine } from './ProgressLine';

interface HomeScreenProps {
  /** Only its lists are counted in the tiles. Typing, the mix, reviews and "Continue" are the same at every level. */
  level: LevelChoice;
  onLevel: (level: LevelChoice) => void;
  /** The list practiced last. */
  current?: Dictionary;
  /** The list after it, offered when it is finished. */
  next?: Dictionary;
  onContinue: (dictionary: Dictionary) => void;
  /** Text for a mix that was started and not finished. */
  startedMix?: string;
  onMix: () => void;
  onReview: () => void;
  onDifficult: () => void;
  onOpenSection: (id: SectionId) => void;
  onOpenGrammar: () => void;
  onOpenTyping: () => void;
  onOpenSummary: () => void;
}

const CARD = 'flex flex-col rounded-2xl border-2 border-line bg-surface px-4 py-3 text-left text-ink hover:border-accent';

interface TileProps {
  icon: React.ComponentProps<typeof Icon>['name'];
  title: string;
  /** Missing if the section has things of several kinds. */
  noun?: string;
  done: number;
  total: number;
  onClick: () => void;
}

const Tile: React.FC<TileProps> = ({ icon, title, noun, done, total, onClick }) => (
  <button type="button" onClick={onClick} className={CARD}>
    <span className="text-accent">
      <Icon name={icon} size={26} />
    </span>
    <span className="mt-1.5 text-[18px] font-bold leading-tight">{title}</span>
    <span className="mb-2.5 text-[15px] text-muted">{done.toLocaleString('en')} of {noun ? countOf(total, noun) : total.toLocaleString('en')} done</span>
    <ProgressLine done={done} total={total} className="mt-auto" />
  </button>
);

/** At "Start" the alphabet comes first. */
const getTiles = (level: LevelChoice) =>
  level === 'Start' ? [...SECTIONS].sort((a, b) => Number(b.id === 'alphabet') - Number(a.id === 'alphabet')) : SECTIONS;

/** The names of the sections that a level has. The rules come before the verbs and prepositions that need them. */
const getTitles = (level: LevelChoice): string[] =>
  getTiles(level).flatMap(({ id, title }) => [
    ...(id === 'verbs' && getTopics(level).length > 0 ? ['Grammar'] : []),
    ...(getLevelLists(id, level).length > 0 ? [title] : []),
  ]);

/** "From A2: Phrasal Verbs, Shadowing": the sections that are new at the next level. */
const describeLater = (level: LevelChoice): string | undefined => {
  if (level === 'All') return undefined;
  const next = STUDY_LEVELS.find(other => compareLevels(other, level) > 0);
  if (!next) return undefined;
  const own = getTitles(level);
  const later = getTitles(next).filter(title => !own.includes(title));
  return later.length > 0 ? `From ${next}: ${later.join(', ')}` : undefined;
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  level,
  onLevel,
  current,
  next,
  onContinue,
  startedMix,
  onMix,
  onReview,
  onDifficult,
  onOpenSection,
  onOpenGrammar,
  onOpenTyping,
  onOpenSummary,
}) => {
  const pageRef = useRef<HTMLElement>(null);
  const shaken = useRef<Element>();
  // Less and less often, so that it does not get annoying
  useShakeHint(true, 'home', () => [(shaken.current = pickVisibleTile(pageRef.current, shaken.current))], 2);

  const due = collectDue().length;
  const allDue = countDue();
  const difficult = collectDifficult().length;
  const allDifficult = countDifficult();
  const shown = current && isFinished(current) && next ? next : current;
  const states = shown && countStates(shown);
  const rounds = shown?.mode === 'shadowing' ? countRounds(shown) : undefined;
  const isStarted =
    shown !== undefined &&
    states !== undefined &&
    // A game can be played before anything is learned
    (states.learned + states.known + states.learning > 0 || Object.keys(loadDone(shown.name)).length > 0);
  const progress = rounds ?? (shown && states && { done: states.learned + states.known, total: shown.ids.length });
  const today = getTodaySummary();
  const todayText = [
    today.practiced.length > 0 && `${today.practiced.length} practiced`,
    today.practiced.length === 0 && today.chosen.length > 0 && `${today.chosen.length} chosen to learn`,
    today.learned.length > 0 && `${today.learned.length} learned`,
    today.mixes > 0 && 'Daily mix done',
  ].filter(Boolean);
  const started = countForMix();
  const topics = getTopics(level);
  const later = describeLater(level);
  const canMix = startedMix !== undefined || started >= MIN_STARTED;

  const mix = (
    <button
      type="button"
      onClick={onMix}
      disabled={!canMix}
      className={`flex w-full items-center justify-between gap-3 rounded-2xl bg-bar px-5 py-4 text-left text-on-bar enabled:hover:brightness-110 disabled:opacity-60 ${canMix ? '' : 'mt-3'}`}
    >
      <span className="min-w-0">
        <span className="block text-[22px] font-bold leading-tight">Daily mix</span>
        <span className="mt-1 block text-[15px]">
          {!canMix
            ? `Choose ${MIN_STARTED} words or phrases to learn, and it opens`
            : startedMix ?? (isMixedToday() ? 'Done today. Take another one?' : `Up to ${Math.min(MIX_SIZE, started)} questions from what you are learning`)}
        </span>
      </span>
      <Icon name="next" size={28} />
    </button>
  );

  return (
    <main ref={pageRef} className="relative mx-auto max-w-[720px] px-5 pb-8 pt-5 md:px-7 md:pt-8">
      {canMix && mix}

      {shown && progress && (
        <button type="button" onClick={() => onContinue(shown)} className={`${CARD} w-full ${canMix ? 'mt-3' : ''}`}>
          <span className="text-[15px] font-semibold text-muted">{isFinished(shown) ? 'Finished' : isStarted ? 'Continue' : 'Begin'}</span>
          <span className="text-[19px] font-bold leading-tight">{shown.title}</span>
          <span className="mb-2 mt-0.5 text-[15px] text-muted">
            {getPlace(shown)} · {progress.done} of {progress.total} {rounds ? 'rounds' : 'done'}
          </span>
          <ProgressLine done={progress.done} total={progress.total} />
        </button>
      )}

      {/* A new learner begins with a list */}
      {!canMix && mix}

      {(allDue > 0 || allDifficult > 0) && (
        <div className="mt-3 grid auto-rows-fr grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
          {allDue > 0 && (
            <button type="button" onClick={onReview} className={CARD}>
              <span className="text-[17px] font-bold text-accent">Today’s review</span>
              <span className="text-[15px] text-muted">{due === 0 ? `Done today. Take ${Math.min(DAILY_LIMIT, allDue)} more?` : allDue > due ? `${due} today · ${allDue} in all` : `${due} to repeat`}</span>
            </button>
          )}
          {allDifficult > 0 && (
            <button type="button" onClick={onDifficult} className={CARD}>
              <span className="text-[17px] font-bold text-accent">Tricky words</span>
              <span className="text-[15px] text-muted">{difficult > 0 ? `${difficult} today · ${allDifficult} in all` : 'Done today. One more round?'}</span>
            </button>
          )}
        </div>
      )}

      <BackupReminder />

      <h2 className="mb-2 mt-7 text-[17px] font-bold">What to practice</h2>
      <div className="mb-3">
        <LevelSwitch
          levels={STUDY_LEVELS}
          value={level}
          onChange={onLevel}
          getProgress={value => {
            const { finished, done, total } = sumParts(countParts(value));
            // The same bar as in the summary
            return { done: finished, total, share: done / Math.max(1, total) };
          }}
        />
      </div>
      <div className="grid auto-rows-fr grid-cols-2 gap-3 md:grid-cols-4">
        {getTiles(level).flatMap(({ id, title, noun, modes }) => {
          const lists = getLevelLists(id, level);
          const { learned, known, total } = countLearned(lists);
          return [
            // It has topics instead of lists
            id === 'verbs' && topics.length > 0 && (
              <Tile key="grammar" icon="grammar" title="Grammar" noun="topic" done={countTopics(loadGrammar(), topics)} total={topics.length} onClick={onOpenGrammar} />
            ),
            lists.length > 0 && (
              <Tile key={id} icon={id} title={title} noun={modes.length === 1 ? noun : undefined} done={learned + known} total={total} onClick={() => onOpenSection(id)} />
            ),
          ];
        })}
        {/* An extra without a level: it is there at every level */}
        {hasKeyboard() && (
          <Tile
            icon="typing"
            title="Typing"
            noun="text"
            done={countTyped(TYPING_TEXTS.map(({ text }) => text.id))}
            total={TYPING_TEXTS.length}
            onClick={onOpenTyping}
          />
        )}
      </div>
      {later && <p className="mt-3 text-[15px] text-muted">{later}</p>}

      <button type="button" onClick={onOpenSummary} className={`${CARD} mt-7 w-full`}>
        <span className="flex w-full items-center gap-3">
          <span className="text-accent">
            <Icon name="week" size={26} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-bold leading-tight">Summary</span>
            <span className="text-[15px] text-muted">{todayText.length > 0 ? `Today: ${todayText.join(', ')}` : 'Today and this week'}</span>
          </span>
          <Icon name="next" />
        </span>
      </button>
      {/* Its tile may be gone at another level */}
      <Peeker key={level} pageRef={pageRef} />
    </main>
  );
};
