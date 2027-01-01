import React, { useState } from 'react';
import { Dictionary, dictionaries, getAllListEntries } from '../dictionaries';
import { EntryKey, HardEntry, Period, getSeconds, getTodaySummary, getWeek, getWeekBefore } from '../progress/history';
import { loadProgress } from '../progress/progress';
import { AGAIN_LIMIT, ReviewItem, countDueTomorrow } from '../progress/review';
import { SECTIONS, countOf, getNoun, getPath, getSection, joinPath } from '../sections';
import { LevelChoice } from '../levels';
import { ListEntry, Mode } from '../types/vocabulary';
import { formatTime } from '../utils/formatTime';
import { Button } from './Button';
import { LevelProgress } from './LevelProgress';
import { ListLink } from './ListLink';
import { PracticeFrame } from './PracticeFrame';
import { Segmented } from './Segmented';

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'this', label: 'This week' },
  { value: 'last', label: 'Last week' },
] as const;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const FULL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const formatDay = (day: number): string =>
  new Date(day * 86_400_000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

/** The sum of what the days show. */
const sumMinutes = (days: Period['days']): number =>
  days.reduce((sum, day) => sum + (day ? Math.round(getSeconds(day) / 60) * 60 : 0), 0);

/** Entries of all lists. One that was removed from the app has none. */
const findEntries = (keys: EntryKey[]): Map<EntryKey, ListEntry> => {
  const found = new Map<EntryKey, ListEntry>();
  const wanted = new Set(keys);
  for (const mode of new Set(keys.map(key => key.split(':')[0] as Mode))) {
    for (const entry of getAllListEntries(mode)) {
      const key: EntryKey = `${mode}:${entry.id}`;
      if (wanted.has(key)) found.set(key, entry);
    }
  }
  return found;
};

const findItem = (key: EntryKey): ReviewItem | undefined => {
  const id = key.slice(key.indexOf(':') + 1);
  const dictionary = dictionaries.find(list => key.startsWith(`${list.mode}:`) && list.ids.includes(id));
  return dictionary && { dictionary, id };
};

/** "8 words, 2 idioms": a group of words is not the same as one word, so they are not added up. */
const describeKinds = (keys: EntryKey[]): string => {
  const counts = new Map<string, number>();
  for (const key of keys) {
    const item = findItem(key);
    if (!item) continue;
    const { mode } = item.dictionary;
    // Groups of two sections would look like one kind
    const name = mode === 'prepositions' ? 'preposition group' : mode === 'mixups' ? 'word-trap group' : getNoun(item.dictionary);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([noun, count]) => countOf(count, noun)).join(', ');
};

const describeMistakes = ({ wrong, shown }: HardEntry): string =>
  [wrong > 0 && `wrong ${wrong}×`, shown > 0 && `answer shown ${shown}×`].filter(Boolean).join(', ');

const Entry: React.FC<{ entry: ListEntry; note?: string }> = ({ entry, note }) => (
  <li className="flex items-baseline justify-between gap-3 border-t border-line py-2">
    <span className="min-w-0 break-words">
      <b>{entry.english}</b>{' '}
      <span lang="uk" className="text-muted">
        {entry.ukrainian}
      </span>
    </span>
    {note && <span className="flex-shrink-0 text-[15px] text-muted">{note}</span>}
  </li>
);

/** A number with what it is made of, and its entries after a tap. */
const Count: React.FC<{ title: string; keys: EntryKey[]; entries?: Map<EntryKey, ListEntry>; /** "By Friday last week: 12" */ before?: string }> = ({ title, keys, entries, before }) => (
  <div className="border-t border-line py-2.5 first:border-t-0">
    <p className="flex items-baseline justify-between gap-3">
      <b className="text-[17px]">{title}</b>
      <b className="text-[21px]">{keys.length}</b>
    </p>
    {keys.length > 0 && <p className="text-[15px] text-muted">{describeKinds(keys)}</p>}
    {before && <p className="text-[15px] text-muted">{before}</p>}
    {entries && keys.length > 0 && (
      <details>
        <summary className="cursor-pointer rounded-lg py-2 text-[15px] font-bold text-accent">Show them</summary>
        <ul>
          {keys.map(key => {
            const entry = entries.get(key);
            return entry && <Entry key={key} entry={entry} />;
          })}
        </ul>
      </details>
    )}
  </div>
);

interface WeeklySummaryProps {
  /** The chosen level. */
  level: LevelChoice;
  onOpenList: (list: Dictionary) => void;
  onPractice: (items: ReviewItem[]) => void;
}

/** How far the levels are, and what was practiced today or in a week. All three periods look the same, so the numbers can be compared. */
export const WeeklySummary: React.FC<WeeklySummaryProps> = ({ level, onOpenList, onPractice }) => {
  const [chosen, setChosen] = useState<'today' | 'this' | 'last'>('today');
  const period = chosen === 'today' ? getTodaySummary() : getWeek(chosen === 'this' ? 0 : 1);
  const { firstDay, since, days, seconds, practiced, chosen: chosenKeys, learned, known, listened, reviewed, remembered, mixes, apart, lists } = period;
  const practicedDays = days.filter(Boolean).length;
  const before = chosen === 'today' ? undefined : getWeekBefore(chosen === 'this' ? 0 : 1);
  const weekday = FULL_DAYS[(before?.days.length ?? 1) - 1];
  const beforeName = chosen === 'last' ? 'The week before' : `Last week by ${weekday}`;
  const compare = (getKeys: (period: Period) => EntryKey[]) => before && `${beforeName}: ${getKeys(before).length}`;
  const tomorrow = chosen === 'last' ? 0 : countDueTomorrow();
  const entries = findEntries([...learned, ...known, ...period.hard.map(({ key }) => key)]);
  // Texts have exercises of their own. What the learner knows needs no practice
  const hard = period.hard
    .flatMap(item => {
      const [entry, found] = [entries.get(item.key), findItem(item.key)];
      if (!entry || !found || found.dictionary.mode === 'shadowing') return [];
      return loadProgress(found.dictionary.name).known.includes(found.id) ? [] : [{ ...item, entry, found }];
    })
    .slice(0, AGAIN_LIMIT);

  return (
    <PracticeFrame>
      <div className="flex flex-col gap-6">
        <LevelProgress level={level} />
        <section className="flex flex-col gap-3">
          <h3 className="text-[17px] font-bold">Your practice</h3>
          <Segmented label="Time" value={chosen} onChange={setChosen} options={PERIODS} isRaised />
          {chosen !== 'today' && (
            <p className="text-[15px] text-muted">
              {formatDay(firstDay)} – {formatDay(firstDay + 6)}
              {since !== undefined && since <= firstDay + 6 && `. Counted since ${formatDay(since)}.`}
            </p>
          )}
        </section>

        {practicedDays === 0 ? (
          <p>{chosen === 'today' ? 'No words or phrases practiced yet today.' : `No words or phrases practiced ${chosen} week.`}</p>
        ) : (
          <>
            <section>
              <h3 className="text-[17px] font-bold">
                Time: {formatTime(chosen === 'today' ? seconds : sumMinutes(days))}
                {chosen !== 'today' && ` on ${countOf(practicedDays, 'day')}`}
              </h3>
              {chosen !== 'today' && (
                <ol className="mt-2 flex gap-1.5">
                  {WEEKDAYS.map((name, i) => {
                    const day = days[i];
                    return (
                      <li
                        key={name}
                        className={`min-w-0 flex-1 rounded-lg py-2 text-center text-sm font-bold ${
                          day ? 'bg-accent text-on-accent' : 'bg-line/60 text-muted'
                        }`}
                      >
                        {name}
                        <span className="block text-xs font-medium">
                          {day ? (getSeconds(day) < 30 ? '<1 min' : formatTime(getSeconds(day))) : <span aria-label="no practice">–</span>}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
              {before && (
                <p className="mt-2 text-[15px] text-muted">
                  {beforeName}: {formatTime(sumMinutes(before.days))} on {countOf(before.days.filter(Boolean).length, 'day')}
                </p>
              )}
              <p className="mt-1 text-[15px] text-muted">Pauses longer than a minute are not counted.</p>
            </section>

            <section className="read-card px-4">
              {chosenKeys.length > 0 && <Count title="Chosen to learn" keys={chosenKeys} before={compare(({ chosen: keys }) => keys)} />}
              <Count title="Practiced" keys={practiced} before={compare(({ practiced: keys }) => keys)} />
              <Count title="New learned" keys={learned} entries={entries} before={compare(({ learned: keys }) => keys)} />
              {known.length > 0 && <Count title="Already knew" keys={known} entries={entries} />}
            </section>

            <ul className="flex flex-col gap-1.5">
              <li>
                <b>Review:</b> {reviewed > 0 ? `remembered ${remembered} of ${reviewed}` : 'nothing was reviewed'}
                {tomorrow > 0 && `. Tomorrow: ${tomorrow} to review`}
              </li>
              {listened > 0 && (
                <li>
                  <b>Listening:</b> listened to {listened} of {practiced.length} practiced
                </li>
              )}
              {mixes > 0 && (
                <li>
                  <b>Daily mix:</b> finished{mixes > 1 && ` ${mixes} times`}
                </li>
              )}
            </ul>

            {hard.length > 0 && (
              <section>
                <h3 className="text-[17px] font-bold">Practice these again</h3>
                <ul className="mb-3 mt-2">
                  {hard.map(item => (
                    <Entry key={item.key} entry={item.entry} note={describeMistakes(item)} />
                  ))}
                </ul>
                <Button onClick={() => onPractice(hard.map(({ found }) => found))}>
                  Practice {hard.length === 1 ? 'it' : `these ${hard.length}`}
                </Button>
              </section>
            )}

            {lists.length > 0 && (
              <section>
                <h3 className="text-[17px] font-bold">Lists</h3>
                <p className="mb-2 text-[15px] text-muted">How far they are now.</p>
                <div className="rounded-2xl border-2 border-line bg-surface p-1">
                  {SECTIONS.flatMap(({ title }) => lists.filter(list => getSection(list).title === title)).map(list => (
                    <ListLink key={list.name} dictionary={list} place={joinPath(getPath(list).slice(0, -1))} onOpen={() => onOpenList(list)} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {apart.length > 0 && (
          <p className="text-[15px] text-muted">
            Also, not counted here: {apart.map(({ title, seconds: spent }) => `${title} ${formatTime(spent)}`).join(', ')}.
          </p>
        )}
      </div>
    </PracticeFrame>
  );
};
