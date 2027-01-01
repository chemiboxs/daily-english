import React, { useEffect, useRef, useState } from 'react';
import { Dictionary } from '../dictionaries';
import useSpeech from '../hooks/useSpeech';
import { recordHeard } from '../progress/history';
import { useTextPlayer } from '../hooks/useTextPlayer';
import { canRecord, useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { Exercise } from '../settings';
import { LEVELS, Level } from '../shadowing';
import { ShadowText } from '../types/vocabulary';
import { splitWords } from '../utils/lookup';
import { DEFAULT_VOICE, RECORDED_VOICES, RecordedVoice, getRecordedVoice } from '../utils/recordings';
import { readStorage, writeStorage } from '../utils/storage';
import { Button } from './Button';
import { Flag } from './Flag';
import { Icon } from './Icon';
import { LookupHint, LookupWords } from './LookupWords';
import { ProgressLine } from './ProgressLine';
import { Segmented } from './Segmented';
import { ShadowCompare } from './ShadowCompare';

const LEVEL_KEY = 'shadowingLevel';
const VOICE_KEY = 'shadowingVoice';
const RECORD_KEY = 'shadowingRecord';

const ROUNDS: Partial<Record<Exercise, { task: string; done: string; next?: { round: Exercise; label: string } }>> = {
  listen: {
    task: 'Just listen. What is happening?',
    done: 'Did you understand the story? Now see the text.',
    next: { round: 'follow', label: 'Next: Follow' },
  },
  follow: {
    task: 'Say it together with the voice.',
    done: 'Now try it without the voice.',
    next: { round: 'read', label: 'Next: Read' },
  },
  read: { task: 'No voice now. Read aloud at the same speed.', done: 'Well done!' },
};

interface ShadowRoundProps {
  text: ShadowText;
  level: Level;
  voice: RecordedVoice;
  isSlow: boolean;
  round: Exercise;
  onRound: (round: Exercise) => void;
  onDone: () => void;
  /** The first round that is not done yet. */
  unfinished?: Exercise;
  next?: Dictionary;
  onOpenNext: () => void;
}

const ShadowRound: React.FC<ShadowRoundProps> = ({ text, level, voice, isSlow, round, onRound, onDone, unfinished, next, onOpenNext }) => {
  const pieces = text[level];
  const { task, done, next: following } = ROUNDS[round] ?? ROUNDS.listen!;
  // After the last round comes one that was left out
  const missing = unfinished && unfinished !== round ? { round: unfinished, label: `Next: ${unfinished === 'listen' ? 'Listen' : 'Follow'}` } : undefined;
  const nextRound = following ?? missing;
  const recorder = useVoiceRecorder();
  const canRecordRound = round === 'read' && canRecord();
  const [wantsRecord, setWantsRecord] = useState(() => readStorage(RECORD_KEY) === '1');
  const [isStarting, setIsStarting] = useState(false);
  const finish = () => {
    if (round !== 'read') recordHeard(`shadowing:${text.id}`);
    recorder.finish();
    onDone();
  };
  const player = useTextPlayer({ pieces, voice, isSilent: round === 'read', isSlow, onEnd: finish });
  const { status, piece, word } = player;
  const isPlaying = status === 'playing';
  const isEnded = status === 'ended';
  const isStarted = status !== 'ready';
  const isBeforeWord = word < 0;

  // The recording waits while the text waits, and knows where each sentence begins
  useEffect(() => {
    if (status === 'playing') recorder.resume();
    if (status === 'paused' || status === 'failed') recorder.pause();
    // The functions are new ones each time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  useEffect(() => {
    if (isPlaying && !isBeforeWord) recorder.mark(piece);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, piece, isBeforeWord]);

  const start = async () => {
    const isNew = !isStarted || isEnded;
    if (!isNew) return player.play();
    if (!canRecordRound || !wantsRecord) {
      recorder.reset();
      return player.play();
    }
    // The browser may ask for the microphone first
    setIsStarting(true);
    const isReady = await recorder.start();
    setIsStarting(false);
    if (isReady) player.play();
  };

  const currentWord = useRef<HTMLSpanElement>(null);
  const lastWord = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    // The page follows the voice until the learner scrolls away from it
    const place = isPlaying && lastWord.current?.getBoundingClientRect();
    const isFollowed = !place || (place.bottom > 0 && place.top < window.innerHeight);
    if (isPlaying && isFollowed) currentWord.current?.scrollIntoView({ block: 'nearest' });
    lastWord.current = isPlaying ? currentWord.current : null;
  }, [isPlaying, piece, word]);

  const getColor = (index: number, wordIndex: number) => {
    if (isEnded || index < piece || (index === piece && wordIndex < word)) return 'text-accent';
    return index === piece && wordIndex === word && isStarted ? 'bg-accent text-on-accent' : '';
  };

  return (
    <>
      <p className="mt-5 text-[19px] font-bold leading-snug">{task}</p>
      {round === 'listen' ? (
        <div className="mt-4 grid min-h-40 place-items-center read-card text-muted">
          <span className="grid place-items-center gap-2">
            <Icon name="shadowing" size={48} />
            The text comes in the next round
          </span>
        </div>
      ) : isEnded && recorder.hasRecording ? (
        <ShadowCompare pieces={pieces} recorder={recorder} />
      ) : (
        // A tap on a word shows its meaning, and the voice waits
        <p className="mt-4 text-[21px] leading-[1.75] md:text-[23px]" onClick={player.pause}>
          {pieces.map((sentence, index) => {
            let count = -1;
            return (
              <React.Fragment key={index}>
                {splitWords(sentence).map(part => {
                  if (!part.isWord) return part.text;
                  const wordIndex = ++count;
                  const isCurrent = isStarted && !isEnded && index === piece && wordIndex === Math.max(0, word);
                  return (
                    <span
                      key={part.start}
                      ref={isCurrent ? currentWord : undefined}
                      className={`-mx-0.5 scroll-mb-44 scroll-mt-10 rounded px-0.5 ${getColor(index, wordIndex)}`}
                    >
                      <LookupWords text={part.text} sentence={sentence} offset={part.start} hasStop={index === 0 && wordIndex === 0} />
                    </span>
                  );
                })}{' '}
              </React.Fragment>
            );
          })}
        </p>
      )}
      {round !== 'listen' && <LookupHint />}
      <p className="mt-3 text-[15px] text-muted">
        {level === 'easy' ? 'Adapted from' : 'From'} {text.source}
      </p>

      <div className="sticky bottom-0 -mx-5 mt-4 bg-page px-5 pb-4 pt-3 md:-mx-3 md:bg-surface md:px-3">
        <ProgressLine done={isEnded ? pieces.length : piece} total={pieces.length} label="sentences" />
        {isEnded && (
          <p role="status" className="mt-3 text-[17px]">
            {done}
          </p>
        )}
        {recorder.error && (
          <p role="alert" className="mt-3 text-[17px] text-warn-ink">
            {recorder.error}
          </p>
        )}
        {status === 'failed' && (
          <p role="alert" className="mt-3 text-[17px] text-warn-ink">
            The voice cannot be loaded. Check the internet and try again.
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {isEnded && nextRound && <Button autoFocus onClick={() => onRound(nextRound.round)}>{nextRound.label}</Button>}
          {isEnded && !nextRound && next && <Button autoFocus onClick={onOpenNext}>Next: “{next.title}”</Button>}
          <Button
            variant={isEnded ? 'outline' : 'primary'}
            disabled={isStarting}
            onClick={isPlaying ? player.pause : start}
            className="flex items-center justify-center gap-2"
          >
            <Icon name={isEnded ? 'review' : isPlaying ? 'pause' : 'play'} />
            {isEnded ? 'Again' : isPlaying ? 'Pause' : isStarted ? 'Continue' : round === 'read' ? 'Start' : 'Play'}
          </Button>
          {isStarted && !isEnded && (
            <Button variant="outline" onClick={player.goBack} className="flex items-center justify-center gap-1.5">
              <Icon name="previous" />
              Sentence
            </Button>
          )}
          {canRecordRound && (!isStarted || isEnded) && (
            <button
              type="button"
              aria-pressed={wantsRecord}
              onClick={() => {
                setWantsRecord(!wantsRecord);
                writeStorage(RECORD_KEY, wantsRecord ? '' : '1');
              }}
              className={`min-h-12 rounded-xl border-2 px-4 text-[15px] font-bold ${
                wantsRecord ? 'border-accent bg-accent text-on-accent' : 'border-edge hover:bg-accent/10'
              }`}
            >
              {wantsRecord ? 'Recording is on' : 'Record yourself'}
            </button>
          )}
          {recorder.isOn && isStarted && !isEnded && <span className="text-[15px] font-semibold text-muted">{isPlaying ? 'Recording' : 'Recording waits'}</span>}
        </div>
        {canRecordRound && wantsRecord && (!isStarted || isEnded) && (
          <p className="mt-2 text-[15px] text-muted">Only you can hear it. It is never saved or sent.</p>
        )}
      </div>
    </>
  );
};

type ShadowAppProps = Omit<ShadowRoundProps, 'level' | 'voice' | 'isSlow'>;

/** A part of a book in three rounds: listen without the text, say it together with the voice, read it alone at the same speed. */
export const ShadowApp: React.FC<ShadowAppProps> = props => {
  const { selectedVoiceURI } = useSpeech();
  const [level, setLevel] = useState<Level>(() => LEVELS.find(({ value }) => value === readStorage(LEVEL_KEY))?.value ?? 'easy');
  const [voiceUri, setVoiceUri] = useState(() => readStorage(VOICE_KEY) ?? selectedVoiceURI);
  const [isSlow, setIsSlow] = useState(false);
  const voice = getRecordedVoice(voiceUri) ?? getRecordedVoice(DEFAULT_VOICE)!;

  return (
    <>
      <Segmented
        label="Version of the text"
        value={level}
        onChange={value => {
          setLevel(value);
          writeStorage(LEVEL_KEY, value);
        }}
        options={LEVELS}
        isRaised
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <button
          type="button"
          aria-pressed={isSlow}
          onClick={() => setIsSlow(!isSlow)}
          className={`min-h-11 rounded-xl border-2 px-4 text-[15px] font-bold ${
            isSlow ? 'border-accent bg-accent text-on-accent' : 'border-edge hover:bg-accent/10'
          }`}
        >
          Slow
        </button>
        <div role="group" aria-label="Voice" className="-mr-2.5 flex items-center">
          {RECORDED_VOICES.map(option => {
            const isChosen = option.uri === voice.uri;
            return (
              <button
                key={option.uri}
                type="button"
                aria-pressed={isChosen}
                aria-label={`${option.accent === 'us' ? 'American' : 'British'} voice`}
                onClick={() => {
                  setVoiceUri(option.uri);
                  writeStorage(VOICE_KEY, option.uri);
                }}
                className="grid h-11 w-14 place-items-center rounded-[10px] hover:bg-accent/10"
              >
                <span className={`rounded-md border-2 p-0.5 ${isChosen ? 'border-accent' : 'border-transparent'}`}>
                  <Flag accent={option.accent} className="h-5 w-[30px]" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {/* Another version, voice or round begins from the start */}
      <ShadowRound key={`${level} ${voice.uri} ${props.round}`} {...props} level={level} voice={voice} isSlow={isSlow} />
    </>
  );
};
