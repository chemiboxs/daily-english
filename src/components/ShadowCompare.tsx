import React, { useEffect } from 'react';
import useSpeech from '../hooks/useSpeech';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { Icon } from './Icon';
import { LookupWords } from './LookupWords';
import { SpeakButton } from './SpeakButton';

/** Every sentence twice: the learner and the voice. The ears decide, there are no points. */
export const ShadowCompare: React.FC<{ pieces: string[]; recorder: ReturnType<typeof useVoiceRecorder> }> = ({ pieces, recorder }) => {
  const { cancel, speakingText } = useSpeech();
  const { playing, play, stopPlaying } = recorder;
  useEffect(() => {
    // Not both at the same time
    if (speakingText !== null) stopPlaying();
    // Only when the voice begins
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speakingText]);

  return (
    <section aria-labelledby="compare-title" className="mt-4">
      <h2 id="compare-title" className="text-[19px] font-bold">
        Compare
      </h2>
      <p className="text-[15px] text-muted">Listen to yourself, then to the voice. The recording is gone when you leave.</p>
      <ol className="mt-2 divide-y divide-line">
        {pieces.map((sentence, i) => (
          <li key={i} className="py-2.5">
            <p className="text-[19px] leading-normal">
              <LookupWords text={sentence} />
            </p>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!recorder.hasSentence(i)}
                aria-label={`${playing === i ? 'Stop' : 'Listen to yourself'}: ${sentence}`}
                onClick={() => {
                  if (playing === i) return stopPlaying();
                  cancel();
                  play(i);
                }}
                className="text-button -ml-3 flex items-center gap-1.5 disabled:opacity-50"
              >
                <Icon name={playing === i ? 'stop' : 'play'} size={20} />
                You
              </button>
              <SpeakButton text={sentence} label={`Listen: ${sentence}`} className="-mr-1.5" />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};
