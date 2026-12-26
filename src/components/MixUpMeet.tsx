import React from 'react';
import { markDifferences } from '../mixUps';
import { findGap } from '../sentences';
import { MixUp } from '../types/vocabulary';
import { LookupWords } from './LookupWords';
import { SpeakButton } from './SpeakButton';

/** The first step: the words side by side, with what they mean and how to tell them apart. */
export const MixUpMeet: React.FC<{ group: Pick<MixUp, 'tip' | 'words'> }> = ({ group }) => {
  const all = group.words.map(word => word.english);
  // Four words are two pairs: "thirteen, thirty" and "fourteen, forty"
  const isPairs = all.length === 4;

  return (
    <>
      <ul className={`mt-4 grid gap-2.5 ${all.length % 2 === 0 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
        {group.words.map(({ english, ukrainian, phrases, speech }) => (
          <li key={english} className="read-card px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[28px] font-bold leading-tight" aria-label={english}>
                {markDifferences(english, isPairs ? all.filter(other => other.slice(0, 2) === english.slice(0, 2)) : all).map(({ letter, isDifferent }, index) => (
                  <span key={index} className={isDifferent ? 'text-accent underline decoration-2 underline-offset-4' : ''}>
                    {letter}
                  </span>
                ))}
              </h2>
              <SpeakButton text={speech ?? english} label={`Listen: ${english}`} className="-mr-1.5" />
            </div>
            <p lang="uk" className="font-semibold">
              {ukrainian}
            </p>
            <p className="mt-1 text-muted [text-wrap:pretty]">
              {findGap(phrases[0], english)?.parts.map(({ text, isGap }, index, parts) => {
                const offset = parts.slice(0, index).reduce((length, part) => length + part.text.length, 0);
                const words = <LookupWords key={index} text={text} sentence={phrases[0]} offset={offset} />;
                return isGap ? (
                  <strong key={index} className="text-ink">
                    {words}
                  </strong>
                ) : (
                  words
                );
              })}
            </p>
          </li>
        ))}
      </ul>
      <p lang="uk" className="mt-4 border-l-4 border-accent/40 pl-3 leading-snug">
        {group.tip}
      </p>
    </>
  );
};
