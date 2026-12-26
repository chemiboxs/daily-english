import React, { useState } from 'react';
import { Explanation, WIKTIONARIES, loadExplanations, loadPhraseExplanations } from '../utils/wiktionary';

type Online =
  | { state: 'closed' | 'loading' | 'failed' }
  | { state: 'loaded'; explanations: Explanation[]; url: string };

/** Loads the explanation of a word or a phrase from the internet, only when it is asked for. */
export const MoreInEnglish: React.FC<{ text: string; kind: 'word' | 'phrase' }> = ({ text, kind }) => {
  const [online, setOnline] = useState<Online>({ state: 'closed' });

  const load = () => {
    setOnline({ state: 'loading' });
    (kind === 'word' ? loadExplanations(text) : loadPhraseExplanations(text)).then(
      found => setOnline({ state: 'loaded', ...found }),
      () => setOnline({ state: 'failed' })
    );
  };

  return (
    <>
      <div role="status" className="mr-2.5">
        {online.state === 'loading' && <p className="py-2.5 text-muted">Loading…</p>}
        {online.state === 'failed' && (
          <p className="pt-2 text-warn-ink">Could not load it. Check the internet connection and try again.</p>
        )}
        {online.state === 'loaded' && (
          <div className="mt-2 border-t border-line pt-2">
            {online.explanations.length === 0 && <p>There is no simple explanation of this {kind}.</p>}
            {online.explanations.map(({ kind: partOfSpeech, senses }, index) => (
              <div key={index} className="mb-2">
                <p className="text-[15px] font-bold text-muted">{partOfSpeech}</p>
                <ul className="flex flex-col gap-1.5">
                  {senses.map(({ text: sense, example }) => (
                    <li key={sense}>
                      {sense}
                      {example && <span className="block text-muted">{example}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {online.explanations.length > 0 && (
              <p className="pb-1 text-[15px] text-muted">
                From{' '}
                <a href={online.url} target="_blank" rel="noopener noreferrer" className="font-bold text-accent underline">
                  {WIKTIONARIES[kind]}
                </a>{' '}
                (CC BY-SA)
              </p>
            )}
          </div>
        )}
      </div>
      {(online.state === 'closed' || online.state === 'failed') && (
        <button type="button" onClick={load} aria-label={`More in English: ${text}`} className="text-button -ml-3">
          {online.state === 'failed' ? 'Try again' : 'More in English'}
        </button>
      )}
    </>
  );
};
