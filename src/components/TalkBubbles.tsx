import React from 'react';
import { SpeakButton } from './SpeakButton';

interface TalkBubbleProps {
  /** Text for the speaker button. Missing while the text is still a secret. */
  speech?: string;
  /** The whole text, while a part of it is still a secret: it keeps the size, so nothing moves after the answer. */
  sizeFor?: string;
  /** Your own words stand on the right. */
  isMine?: boolean;
  children: React.ReactNode;
}

/** What one person says in a conversation. */
export const TalkBubble: React.FC<TalkBubbleProps> = ({ speech, sizeFor, isMine = false, children }) => (
  <div
    className={`flex min-h-14 w-fit max-w-[92%] items-center gap-1 rounded-2xl border-2 px-3.5 py-1 text-[18px] leading-snug md:text-[20px] ${
      isMine ? 'ml-auto rounded-br-md border-accent/30 bg-accent/10' : 'rounded-bl-md border-line bg-field'
    }`}
  >
    <div className="grid min-w-0 py-1 [text-wrap:pretty]">
      <p className="col-start-1 row-start-1">{children}</p>
      {sizeFor && (
        <p aria-hidden="true" className="invisible col-start-1 row-start-1 px-1 font-bold">
          {sizeFor}
        </p>
      )}
    </div>
    {speech ? (
      <SpeakButton text={speech} label={`Listen: ${speech}`} className="-mr-1.5" />
    ) : (
      <span className="-mr-1.5 h-11 w-[84px] flex-none" />
    )}
  </div>
);
