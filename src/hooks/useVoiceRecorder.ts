import { useEffect, useRef, useState } from 'react';

/** The learner may finish the last sentence a moment after the text. */
const TAIL_MS = 700;
/** The same between two sentences, and a word can begin a little early. */
const EARLY = 0.25;
const LATE = 0.6;

interface Segment {
  /** Seconds in the recording. */
  from: number;
  to: number;
}

/**
 * Records the learner sentence by sentence and plays it back. The recording lives only in the memory of this page:
 * nothing is saved or sent, and it is gone when the learner leaves.
 */
export const useVoiceRecorder = () => {
  const [recording, setRecording] = useState<{ buffer: AudioBuffer; segments: Segment[] } | null>(null);
  const [error, setError] = useState('');
  const [isOn, setIsOn] = useState(false);
  /** The sentence that is played back. */
  const [playing, setPlaying] = useState<number | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const context = useRef<AudioContext | null>(null);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const segments = useRef<Segment[]>([]);
  const current = useRef<number | null>(null);
  /** The time in the recording: pauses are not in it. */
  const clock = useRef({ passed: 0, since: null as number | null });
  const isGone = useRef(false);

  const getTime = () => (clock.current.passed + (clock.current.since === null ? 0 : performance.now() - clock.current.since)) / 1000;
  const release = () => {
    recorder.current?.stream.getTracks().forEach(track => track.stop());
    recorder.current = null;
  };
  const stopPlaying = () => {
    source.current?.stop();
    source.current = null;
    setPlaying(null);
  };
  const closeSegment = () => {
    if (current.current !== null) segments.current[current.current].to = getTime();
    current.current = null;
  };

  /** Forgets the last recording and its error. */
  const reset = () => {
    stopPlaying();
    setRecording(null);
    setError('');
    setIsOn(false);
    release();
  };

  /** Asks for the microphone if it has to. False if there is none to use. */
  const start = async (): Promise<boolean> => {
    reset();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (isGone.current) {
        stream.getTracks().forEach(track => track.stop());
        return false;
      }
      const own = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      own.ondataavailable = ({ data }) => chunks.push(data);
      own.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        if (isGone.current || recorder.current !== own) return;
        recorder.current = null;
        setIsOn(false);
        try {
          context.current ??= new AudioContext();
          const buffer = await context.current.decodeAudioData(await new Blob(chunks, { type: own.mimeType }).arrayBuffer());
          if (!isGone.current) setRecording({ buffer, segments: segments.current });
        } catch {
          setError('The recording could not be read. Try once more.');
        }
      };
      own.start();
      recorder.current = own;
      segments.current = [];
      current.current = null;
      clock.current = { passed: 0, since: performance.now() };
      setIsOn(true);
      return true;
    } catch (problem) {
      const name = problem instanceof DOMException ? problem.name : '';
      setError(
        name === 'NotFoundError'
          ? 'No microphone was found. You can read without recording.'
          : name === 'NotAllowedError'
            ? 'The microphone is blocked. Allow it for this site in the browser, or read without recording.'
            : 'The microphone cannot be used now. You can read without recording.'
      );
      return false;
    }
  };

  const pause = () => {
    if (recorder.current?.state !== 'recording') return;
    recorder.current.pause();
    clock.current = { passed: getTime() * 1000, since: null };
  };
  const resume = () => {
    if (recorder.current?.state !== 'paused') return;
    recorder.current.resume();
    clock.current.since = performance.now();
  };
  /** A sentence begins. If it is read again, the last time counts. */
  const mark = (sentence: number) => {
    if (!recorder.current) return;
    closeSegment();
    const time = getTime();
    segments.current[sentence] = { from: time, to: time };
    current.current = sentence;
  };
  const finish = () => {
    const own = recorder.current;
    if (!own) return;
    closeSegment();
    setTimeout(() => own.state !== 'inactive' && own.stop(), TAIL_MS);
  };

  const play = (sentence: number) => {
    const segment = recording?.segments[sentence];
    if (!recording || !segment || !context.current) return;
    stopPlaying();
    const node = context.current.createBufferSource();
    node.buffer = recording.buffer;
    node.connect(context.current.destination);
    node.onended = () => {
      if (source.current !== node) return;
      source.current = null;
      setPlaying(null);
    };
    const from = Math.max(0, segment.from - EARLY);
    void context.current.resume();
    node.start(0, from, segment.to + LATE - from);
    source.current = node;
    setPlaying(sentence);
  };

  useEffect(() => {
    isGone.current = false;
    return () => {
      isGone.current = true;
      source.current?.stop();
      if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
      release();
      void context.current?.close();
      context.current = null;
    };
  }, []);

  return { isOn, error, playing, hasRecording: recording !== null, hasSentence: (i: number) => recording?.segments[i] !== undefined, reset, start, pause, resume, mark, finish, play, stopPlaying };
};

/** False in old browsers and on pages without https. */
export const canRecord = (): boolean => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
