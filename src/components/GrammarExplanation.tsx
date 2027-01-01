import React, { useState } from 'react';
import { countLevels, saveGrammarTab } from '../progress/grammar';
import { getShortTitle, findTopic, getFormLines, getLevelCount } from '../grammar';
import { SECTIONS, SectionId, countLearned, countOf, getSectionLists } from '../sections';
import { Topic } from '../types/grammar';
import { Icon } from './Icon';
import { LookupHint, LookupWords } from './LookupWords';
import { SpeakButton } from './SpeakButton';
import { GrammarTimeline } from './GrammarTimeline';

const Title: React.FC<{ children: React.ReactNode }> = ({ children }) => <h2 className="mb-2 mt-8 text-[19px] font-bold">{children}</h2>;

const Example: React.FC<{ text: string; isStrong?: boolean }> = ({ text, isStrong = false }) => (
  <p className="flex items-center justify-between gap-2">
    <span className={`min-w-0 text-[18px] leading-snug ${isStrong ? 'font-bold' : ''}`}>
      <LookupWords text={text} />
    </span>
    <SpeakButton text={text} label={`Listen: ${text}`} className="-mr-2" />
  </p>
);

/** "[is]" is the helper verb and "{working}" the main one. */
const FormLine: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(\[[^\]]*\]|\{[^}]*\})/).map((part, i) =>
      /^[[{]/.test(part) ? (
        <span key={i} className={`rounded-md px-1.5 ${part[0] === '[' ? 'bg-finger-left' : 'bg-finger-ring'}`}>
          {part.slice(1, -1)}
        </span>
      ) : (
        part
      )
    )}
  </>
);

interface GrammarExplanationProps {
  topic: Topic;
  onOpenTopic: (id: string) => void;
  onOpenSection: (id: SectionId) => void;
  children: React.ReactNode;
}

/** Everything about a topic on one page. Every word can be tapped for its meaning. */
export const GrammarExplanation: React.FC<GrammarExplanationProps> = ({ topic, onOpenTopic, onOpenSection, children }) => {
  const { gist, same, path = [], line, uses, forms = [], notes, signals = [], mistakes, compare, links = [] } = topic.explanation;
  const subjects = ['I', 'You', 'He', 'She', 'It', 'We', 'They'].filter(subject => forms.some(form => form.subjects.includes(subject)));
  const [subject, setSubject] = useState(subjects.includes('She') ? 'She' : subjects[0]);
  const lines = getFormLines(topic, subject);
  const names = compare?.names ?? [topic.title, findTopic(compare?.with)?.title ?? ''].map(getShortTitle);

  const openExplanation = (id: string) => {
    saveGrammarTab(id, 'explanation');
    onOpenTopic(id);
  };
  const getLink = ({ topic: id, section: sectionId }: (typeof links)[number]) => {
    const linked = findTopic(id);
    if (linked) return { title: linked.title, state: `${countLevels(linked.id)} of ${getLevelCount(linked)} steps`, open: () => openExplanation(linked.id) };
    const section = SECTIONS.find(item => item.id === sectionId);
    if (!section) return undefined;
    const { learned, known, total } = countLearned(getSectionLists(section.id));
    return { title: section.title, state: `${learned + known} of ${countOf(total, section.noun)} done`, open: () => onOpenSection(section.id) };
  };
  return (
    <>
      <p className="text-[21px] font-semibold leading-snug md:text-[23px]">
        <LookupWords text={gist} />
      </p>
      <LookupHint />
      {line && <GrammarTimeline line={line} />}
      {same && (
        <p className="read-card mt-4 flex flex-wrap gap-x-7 gap-y-1 px-4 py-3 text-[20px]">
          <span lang="uk">{same.ukrainian}</span>
          <span className="font-bold">
            <FormLine text={same.english} />
          </span>
        </p>
      )}
      {path.length > 0 && (
        <div className={`mt-4 grid gap-2.5 ${path.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
          {path.map(({ when, word, example }) => (
            <div key={when} className="read-card flex flex-col px-4 py-3">
              <p className="leading-snug">
                <LookupWords text={when} />
              </p>
              <p className="mt-auto pt-2 text-[24px] font-bold leading-tight text-accent">{word}</p>
              <Example text={example} />
            </div>
          ))}
        </div>
      )}

      <Title>When we use it</Title>
      <div className="grid gap-2.5 md:grid-cols-2">
        {uses.map(({ title, examples }) => (
          <div key={title} className="read-card px-4 py-3">
            <h3 className="font-bold">
              <LookupWords text={title} />
            </h3>
            {examples.map(example => (
              <Example key={example} text={example} />
            ))}
          </div>
        ))}
      </div>

      {lines && <Title>How to make it</Title>}
      {subjects.length > 0 && (
        <div role="group" aria-label="Person" className="flex flex-wrap gap-2">
          {subjects.map(name => (
            <button
              key={name}
              type="button"
              aria-pressed={name === subject}
              onClick={() => setSubject(name)}
              className={`min-h-11 min-w-11 rounded-xl border-2 px-3 text-[17px] font-bold ${
                name === subject ? 'border-accent bg-accent text-on-accent' : 'border-edge bg-field hover:border-accent'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {lines && (
        <dl aria-live="polite" className="mt-4 grid grid-cols-[76px_1fr] items-baseline gap-x-3 gap-y-2 text-[18px] md:text-[20px]">
          {([['Positive', lines.positive], ['Negative', lines.negative], ['Question', lines.question], ['Answer', lines.answer]] as const).map(([name, text]) => (
            <React.Fragment key={name}>
              <dt className="text-[15px] font-semibold text-muted">{name}</dt>
              <dd>
                <FormLine text={text} />
              </dd>
            </React.Fragment>
          ))}
        </dl>
      )}
      <div className="mt-4 flex flex-col gap-2">
        {notes.map(({ title, text }) => (
          <p key={title} className="leading-snug">
            <span className="font-bold">{title}: </span>
            <LookupWords text={text} />
          </p>
        ))}
      </div>

      {signals.length > 0 && (
        <>
          <Title>Signal words</Title>
          <p className="flex flex-wrap gap-1.5">
            {signals.map(signal => (
              <span key={signal} className="rounded-lg bg-accent/10 px-2.5 py-1 font-semibold">
                <LookupWords text={signal} />
              </span>
            ))}
          </p>
        </>
      )}

      <Title>Common mistakes</Title>
      <ul>
        {mistakes.map(({ wrong, right, why }) => (
          <li key={wrong} className="grid gap-x-4 border-t-2 border-line py-2.5 md:grid-cols-2">
            <s className="text-warn-ink">
              <span className="sr-only">Wrong: </span>
              {wrong}
            </s>
            <span className="font-bold text-ok-ink">
              <span className="sr-only">Right: </span>
              <LookupWords text={right} />
            </span>
            <span className="text-[15px] text-muted md:col-span-2">
              <LookupWords text={why} />
            </span>
          </li>
        ))}
      </ul>

      {compare && (
        <>
          <Title>
            {names[0]} or {compare.names ? names[1].toLowerCase() : names[1]}?
          </Title>
          <div className="flex flex-col gap-2.5">
            {compare.pairs.map(({ own, ownWhy, other: otherText, otherWhy }) => (
              <div key={own} className="grid gap-2.5 md:grid-cols-2">
                {[
                  { name: names[0], text: own, why: ownWhy },
                  { name: names[1], text: otherText, why: otherWhy },
                ].map(({ name, text, why }) => (
                  <div key={name} className="read-card px-4 py-3">
                    <p className="text-[15px] font-semibold text-muted">{name}</p>
                    <Example text={text} isStrong />
                    <p className="text-[15px]">
                      <LookupWords text={why} />
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
      {links.length > 0 && (
        <div className="mt-8 flex flex-col gap-2.5">
          {links.map(item => {
            const link = getLink(item);
            return (
              link && (
                <button key={link.title} type="button" onClick={link.open} className="flex w-full items-center gap-3 rounded-2xl border-2 border-edge bg-field px-4 py-3 text-left hover:border-accent">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-bold">{link.title}</span>
                    <span className="text-[15px] text-muted">
                      {item.text} · {link.state}
                    </span>
                  </span>
                  <Icon name="next" size={24} />
                </button>
              )
            );
          })}
        </div>
      )}
      <div className="mt-8">{children}</div>
    </>
  );
};
