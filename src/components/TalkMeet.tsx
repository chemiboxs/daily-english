import React from 'react';
import { getMeetLine, getReplyParts } from '../talks';
import { TalkSet } from '../types/vocabulary';
import { LookupWords } from './LookupWords';
import { SentenceText } from './SentenceText';
import { SpeakButton } from './SpeakButton';
import { TalkBubble } from './TalkBubbles';

/** The first step: every expression with its meaning and a short conversation. */
export const TalkMeet: React.FC<{ set: TalkSet }> = ({ set }) => (
  <ul className="mt-4 grid gap-2.5">
    {set.items.map(talk => {
      const { line, reply } = getMeetLine(talk);
      return (
        <li key={talk.english} className="read-card px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[24px] font-bold leading-tight">{talk.english}</h2>
            <SpeakButton text={talk.english} label={`Listen: ${talk.english}`} className="-mr-1.5" />
          </div>
          <p lang="uk" className="font-semibold">
            {talk.ukrainian}
          </p>
          <div className="mt-2 flex flex-col gap-1.5">
            <TalkBubble speech={line}>
              <LookupWords text={line} />
            </TalkBubble>
            <TalkBubble speech={reply} isMine>
              <SentenceText parts={getReplyParts(reply, talk.english)} mode="full" answer="shown" />
            </TalkBubble>
          </div>
          {talk.tip && (
            <p lang="uk" className="mt-2 text-[16px] leading-snug text-muted">
              {talk.tip}
            </p>
          )}
        </li>
      );
    })}
  </ul>
);
