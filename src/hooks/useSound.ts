import { Sound, playSound } from '../utils/sounds';
import useSpeech from './useSpeech';

/** Plays an effect after an answer, but never over a voice that is reading. */
export const useSound = () => {
  const { speakingText } = useSpeech();
  return (sound: Sound) => {
    if (speakingText === null) playSound(sound);
  };
};
