import { readStorage, writeStorage } from './storage';

/** Soft effects in the sound of a singing bowl. They are made in the browser, so there are no files to load. */
export type Sound = 'right' | 'wrong' | 'shown' | 'skipped' | 'next' | 'finished';

/** The sound for the result of a question. */
export const RESULT_SOUNDS = { correct: 'right', wrong: 'wrong', shown: 'shown' } as const;

const KEY = 'sounds';

/** On until it is switched off. */
export const loadSounds = (): boolean => readStorage(KEY) !== 'off';
export const saveSounds = (on: boolean): void => writeStorage(KEY, on ? 'on' : 'off');

/** Seconds until a note has its full strength. A slow start is what makes it soft. */
const ATTACK = 0.05;
/** The tones of one note: multiple of its pitch, strength, seconds until it has faded. */
const TONES = [
  [1, 0.6, 2.2],
  [1.004, 0.4, 2.2],
  [2.71, 0.06, 0.9],
];
/** Notes: pitch in Hz, start in seconds, strength. The volumes make every effect at least 20 dB quieter than the voices. */
const SOUNDS: Record<Sound, { volume: number; fade: number; notes: number[][] }> = {
  right: { volume: 0.055, fade: 1, notes: [[523.25, 0, 0.8], [659.25, 0.1, 1]] },
  // One note that does not go down, so that a mistake does not sound like a failure
  wrong: { volume: 0.071, fade: 0.55, notes: [[392, 0, 1]] },
  // Two notes together, like something that opens
  shown: { volume: 0.045, fade: 0.6, notes: [[392, 0, 0.8], [587.33, 0.03, 0.7]] },
  skipped: { volume: 0.05, fade: 0.3, notes: [[440, 0, 1]] },
  // The shortest and quietest one, because it is heard most often
  next: { volume: 0.04, fade: 0.15, notes: [[523.25, 0, 1]] },
  finished: {
    volume: 0.051,
    fade: 1,
    notes: [[392, 0, 0.75], [523.25, 0.17, 0.8], [659.25, 0.34, 0.9], [783.99, 0.55, 1]],
  },
};

let context: AudioContext | undefined;
let playing: GainNode[] = [];
let sleepTimer: number | undefined;

/** Fades the effect away, for example because a voice starts to read. */
export const stopSound = (): void => {
  for (const { gain } of playing) gain.setTargetAtTime(0, context?.currentTime ?? 0, 0.03);
  playing = [];
};

/** Call it only after a tap or a key, otherwise the browser does not allow sound. */
export const playSound = (sound: Sound): void => {
  if (!loadSounds()) return;
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => {});
    // A quick "Next" lets the sound of the right answer ring out
    if (sound !== 'next') stopSound();
    const { volume, fade, notes } = SOUNDS[sound];
    const output = context.createGain();
    output.gain.value = volume;
    output.connect(context.destination);
    playing.push(output);

    for (const [pitch, start, strength] of notes) {
      for (const [multiple, amount, seconds] of TONES) {
        const from = context.currentTime + 0.02 + start;
        const to = from + ATTACK + seconds * fade;
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.frequency.value = pitch * multiple;
        gain.gain.setValueAtTime(0, from);
        gain.gain.linearRampToValueAtTime(strength * amount, from + ATTACK);
        gain.gain.exponentialRampToValueAtTime(0.00001, to);
        tone.connect(gain).connect(output);
        tone.start(from);
        tone.stop(to);
      }
    }
    // Audio that stays switched on would use the battery of a phone
    window.clearTimeout(sleepTimer);
    sleepTimer = window.setTimeout(() => void context?.suspend(), 4000);
  } catch {
    // Without sound the app works the same
  }
};
