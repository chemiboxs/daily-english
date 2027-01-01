import React, { useContext, useEffect, useRef } from 'react';
import { EntryContext } from '../context/EntryContext';
import useSpeech from '../hooks/useSpeech';
import { recordHeard } from '../progress/history';
import { RECORDED_VOICES, RecordedVoice } from '../utils/recordings';
import { Flag } from './Flag';
import { Icon } from './Icon';

interface SpeakButtonProps {
  text: string;
  /** Name for screen readers, for example "Listen to sentence 1". */
  label: string;
  className?: string;
}

const useReading = (text: string) => {
  const { speak, cancel, speakingText, speakingAccent } = useSpeech();
  const entry = useContext(EntryContext);
  const isPlaying = speakingText === text;

  // The sound stops when its button disappears or gets another text, otherwise nothing on the screen could stop it
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    stopRef.current = isPlaying ? cancel : null;
  });
  useEffect(() => () => stopRef.current?.(), [text]);

  return {
    accent: isPlaying ? speakingAccent : null,
    isPlaying,
    cancel,
    play: (voice?: RecordedVoice) =>
      speak(text, { voice, onHeard: () => entry && recordHeard(entry) }),
  };
};

interface FlagButtonsProps extends SpeakButtonProps {
  isLarge?: boolean;
  /** Text before the flags: they always stand on the right of what they read. */
  children?: React.ReactNode;
}

/** Two flags that read the text aloud, in American or British English. While one is reading, it stops the sound. */
export const SpeakButton: React.FC<FlagButtonsProps> = ({ text, label, className = '', isLarge = false, children }) => {
  const { accent, play, cancel } = useReading(text);

  return (
    <span className={`flex items-center ${children ? 'min-w-0' : 'shrink-0'} ${className}`}>
      {children && <span className="min-w-0 flex-1 truncate pr-2 font-bold">{children}</span>}
      {RECORDED_VOICES.map(voice => {
        const isPlaying = accent === voice.accent;
        return (
          <button
            key={voice.uri}
            type="button"
            onMouseDown={e => e.preventDefault()}
            onClick={() => (isPlaying ? cancel() : play(voice))}
            aria-label={isPlaying ? 'Stop' : `${label}, ${voice.accent === 'us' ? 'American' : 'British'} voice`}
            className={`grid shrink-0 place-items-center rounded-[10px] hover:bg-accent/10 ${isLarge ? 'h-14 w-16' : 'h-11 w-[42px]'}`}
          >
            <span className="relative grid place-items-center">
              <Flag accent={voice.accent} className={isLarge ? 'h-8 w-12' : 'h-5 w-[30px]'} />
              <span
                className={`absolute grid place-items-center bg-accent text-on-accent ${
                  isPlaying
                    ? `rounded-md ${isLarge ? 'h-7 w-7' : 'h-5 w-5'}`
                    : `rounded-full ${isLarge ? '-bottom-1.5 -right-1.5 h-6 w-6' : '-bottom-1.5 -right-1 h-4 w-4'}`
                }`}
              >
                <Icon name={isPlaying ? 'stop' : 'speaker'} size={isLarge ? 16 : isPlaying ? 14 : 11} />
              </span>
            </span>
          </button>
        );
      })}
    </span>
  );
};

/** Reads the text with the voice that is chosen in Settings. */
export const TryVoiceButton: React.FC<SpeakButtonProps> = ({ text, label, className = '' }) => {
  const { isPlaying, play, cancel } = useReading(text);

  return (
    <button
      type="button"
      onMouseDown={e => e.preventDefault()}
      onClick={() => (isPlaying ? cancel() : play())}
      aria-label={isPlaying ? 'Stop' : label}
      className={`icon-button text-accent ${className}`}
    >
      <Icon name={isPlaying ? 'stop' : 'speaker'} />
    </button>
  );
};

/** Keeps the place of the flags until they may be shown, so that the text does not move. */
export const SpeakPlace: React.FC = () => <span className="-mr-1.5 h-11 w-[84px] flex-none" />;
