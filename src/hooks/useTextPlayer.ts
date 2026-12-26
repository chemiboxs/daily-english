import { useEffect, useRef, useState } from 'react';
import { handleAction } from '../progress/activity';
import { WordTimes, loadWordTimes, stretch } from '../shadowing';
import { RecordedVoice, loadRecording } from '../utils/recordings';
import useSpeech from './useSpeech';

const SLOW = 0.75;
/** Between two pieces, so that the learner can finish the last one. */
const PAUSE = 450;
/** The saved times are this much late, measured at the pauses in the recordings. */
const EARLIER = 60;
/** Before the first word, when there is no voice to wait for. */
const LEAD_IN = 1200;

interface PlayerOptions {
  pieces: string[];
  voice: RecordedVoice;
  /** Without sound only the time goes on: the learner reads. */
  isSilent: boolean;
  isSlow: boolean;
  onEnd: () => void;
}

interface Place {
  piece: number;
  /** The word that is read now. -1 before the first one. */
  word: number;
}

const START: Place = { piece: 0, word: -1 };

/** Plays a text piece by piece and tells which word is read. The options, apart from the speed, must stay the same. */
export const useTextPlayer = ({ pieces, voice, isSilent, isSlow, onEnd }: PlayerOptions) => {
  const { cancel, speakingText } = useSpeech();
  const [place, setPlace] = useState(START);
  const [status, setStatus] = useState<'ready' | 'playing' | 'paused' | 'ended' | 'failed'>('ready');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urls = useRef(new Map<number, Promise<string>>());
  /** Where to go on: the piece, and milliseconds in it. */
  const position = useRef({ piece: 0, time: 0 });
  /** Changes with every start and stop, so that an old one does not go on. */
  const turn = useRef(0);
  const speed = useRef(1);
  const end = useRef(onEnd);
  const pauseRef = useRef(() => {});
  useEffect(() => {
    speed.current = isSlow ? SLOW : 1;
    if (audioRef.current) audioRef.current.playbackRate = speed.current;
    end.current = onEnd;
  });

  const load = (piece: number): Promise<string> => {
    const loaded = urls.current.get(piece) ?? loadRecording(pieces[piece], voice).then(blob => URL.createObjectURL(blob));
    urls.current.set(piece, loaded);
    // It is tried again the next time
    loaded.catch(() => urls.current.delete(piece));
    return loaded;
  };

  const show = (piece: number, word: number) =>
    setPlace(current => (current.piece === piece && current.word === word ? current : { piece, word }));

  /** Calls `step` for every picture on the screen until it returns true. False if the player was stopped. */
  const run = (own: number, step: (passed: number) => boolean) =>
    new Promise<boolean>(resolve => {
      let last = performance.now();
      const next = (now: number) => {
        if (own !== turn.current) return resolve(false);
        const passed = Math.max(0, now - last);
        last = now;
        if (step(passed)) return resolve(true);
        requestAnimationFrame(next);
      };
      requestAnimationFrame(next);
    });

  const wait = (own: number, length: number) => {
    let left = length;
    return run(own, passed => (left -= passed * speed.current) <= 0);
  };

  const showWord = (piece: number, { starts }: WordTimes, time: number) => {
    position.current = { piece, time };
    show(piece, starts.filter(start => start <= time + EARLIER).length - 1);
  };

  const read = async (own: number, piece: number, from: number): Promise<boolean> => {
    const times = await loadWordTimes(pieces[piece], voice);
    if (own !== turn.current) return false;
    if (isSilent) {
      let time = from;
      return run(own, passed => {
        time += passed * speed.current;
        showWord(piece, times, time);
        return time >= times.length;
      });
    }
    const url = await load(piece);
    if (own !== turn.current) return false;
    if (piece + 1 < pieces.length) void load(piece + 1).catch(() => undefined);
    const audio = (audioRef.current ??= new Audio());
    audio.src = url;
    if (from > 0) audio.currentTime = from / 1000;
    await audio.play();
    if (own !== turn.current) return false;
    audio.playbackRate = speed.current;
    const real = Number.isFinite(audio.duration) ? stretch(times, audio.duration * 1000) : times;
    return run(own, () => {
      showWord(piece, real, audio.currentTime * 1000);
      // At the very end the browser can say "paused" a moment before "ended"
      const isOver = audio.ended || (audio.paused && audio.currentTime > audio.duration - 0.1);
      // Stopped from outside: a phone call, or the button of the headphones
      if (audio.paused && !isOver) pauseRef.current();
      return isOver;
    });
  };

  const stop = () => {
    turn.current++;
    audioRef.current?.pause();
  };

  const pause = () => {
    if (status !== 'playing') return;
    stop();
    setStatus('paused');
  };

  const playFrom = async (piece: number, time: number) => {
    stop();
    cancel();
    const own = turn.current;
    position.current = { piece, time };
    if (time === 0) show(piece, -1);
    setStatus('playing');
    try {
      if (isSilent && !(await wait(own, LEAD_IN))) return;
      for (let current = piece; current < pieces.length; current++) {
        if (!(await read(own, current, current === piece ? time : 0))) return;
        handleAction();
        position.current = { piece: Math.min(current + 1, pieces.length - 1), time: 0 };
        if (current + 1 < pieces.length && !(await wait(own, PAUSE))) return;
      }
      stop();
      setStatus('ended');
      end.current();
    } catch {
      if (own !== turn.current) return;
      stop();
      setStatus('failed');
    }
  };

  useEffect(() => {
    pauseRef.current = pause;
  });
  // The voice of a tapped word must not speak at the same time
  useEffect(() => {
    if (speakingText !== null) pauseRef.current();
  }, [speakingText]);
  useEffect(() => {
    const handle = () => document.visibilityState === 'hidden' && pauseRef.current();
    document.addEventListener('visibilitychange', handle);
    const loaded = urls.current;
    return () => {
      document.removeEventListener('visibilitychange', handle);
      turn.current++;
      audioRef.current?.pause();
      loaded.forEach(url => url.then(URL.revokeObjectURL, () => undefined));
      loaded.clear();
    };
  }, []);

  return {
    ...place,
    status,
    pause,
    /** Goes on after a pause, or begins again after the end. */
    play: () => void (status === 'paused' || status === 'failed' ? playFrom(position.current.piece, position.current.time) : playFrom(0, 0)),
    /** The start of this piece, or the piece before it if this one has just begun. */
    goBack: () => {
      const { piece, time } = position.current;
      void playFrom(status === 'ended' ? piece : Math.max(0, time > 1500 ? piece : piece - 1), 0);
    },
  };
};
