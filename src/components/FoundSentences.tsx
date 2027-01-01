import React, { useState } from 'react';
import { FoundSentence } from '../allWords';
import { Dictionary } from '../dictionaries';
import { LookupWords } from './LookupWords';
import { SourcePath, TopicPath } from './SourcePath';
import { SpeakButton } from './SpeakButton';

const FIRST = 5;
const MORE = 50;

interface FoundSentencesProps {
  sentences: FoundSentence[];
  onOpenList: (list: Dictionary, word?: string) => void;
  onOpenTopic: (id: string) => void;
}

/** The sentences of all sections with the text of the search. A frequent word has thousands of them, so they come in parts. */
export const FoundSentences: React.FC<FoundSentencesProps> = ({ sentences, onOpenList, onOpenTopic }) => {
  const [count, setCount] = useState(FIRST);
  const more = Math.min(MORE, sentences.length - count);
  return (
    <section aria-labelledby="found-sentences" className="border-b border-line px-5 py-3 md:px-7">
      <h3 id="found-sentences" className="font-bold">
        In sentences
      </h3>
      <ul>
        {sentences.slice(0, count).map(({ phrase, list, english, topic, isFalse, marked }) => (
          <li key={phrase} className="py-1.5 text-muted">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 text-[17px] leading-snug">
                <LookupWords text={phrase} marked={marked} />
              </p>
              <SpeakButton text={phrase} label={`Listen: ${phrase}`} className="-mr-1.5" />
            </div>
            {list && <SourcePath list={list} word={english} isFalse={isFalse} onOpen={onOpenList} />}
            {topic && <TopicPath id={topic} onOpen={onOpenTopic} />}
          </li>
        ))}
      </ul>
      {more > 0 && (
        <button type="button" onClick={() => setCount(count + more)} className="text-button -ml-3">
          Show {more} more
        </button>
      )}
    </section>
  );
};
