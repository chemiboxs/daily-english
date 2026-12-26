import { useEffect, useRef, useState } from 'react';
import useSpeech from './useSpeech';

/** Without a tap for so long the learner is stuck. The hint is repeated after the same time. */
const STUCK_MS = 8000;

/** A gentle shake, or a slow blink for those who switched off motion on their device. */
const shake = (tile: Element | null | undefined): void => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) tile?.animate({ opacity: [1, 0.4, 1] }, 900);
  else tile?.animate({ transform: ['none', 'translateX(-3px)', 'translateX(3px)', 'translateX(-3px)', 'translateX(3px)', 'none'] }, 600);
};

/**
 * Shakes what has to be tapped next when the learner is stuck. The waiting starts again when `step` changes: after every tap.
 * With `growth` 2 every pause is twice as long as the one before.
 */
export const useShakeHint = (isOn: boolean, step: unknown, getTiles: () => (Element | null | undefined)[], growth = 1): void => {
  const latest = useRef(getTiles);
  useEffect(() => {
    latest.current = getTiles;
  });
  useEffect(() => {
    if (!isOn) return;
    let pause = STUCK_MS;
    let timer = 0;
    const wait = () => {
      timer = window.setTimeout(() => {
        // Nothing moves behind an open window
        if (!document.querySelector('[aria-modal="true"]')) {
          latest.current().forEach(shake);
          pause *= growth;
        }
        wait();
      }, pause);
    };
    wait();
    return () => clearTimeout(timer);
  }, [isOn, step, growth]);
};

/** Has the learner listened to one of these texts since the question came? */
export const useHeard = (texts: (string | undefined)[], question: string): boolean => {
  const { speakingText } = useSpeech();
  const [heard, setHeard] = useState<string>();
  if (speakingText !== null && texts.includes(speakingText) && heard !== question) setHeard(question);
  return heard === question;
};

/** Shakes the flags until the learner has listened. The answer is not given away. */
export const useListenHint = (isAsked: boolean, texts: (string | undefined)[], question: string) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isHeard = useHeard(texts, question);
  useShakeHint(isAsked && !isHeard, question, () => [ref.current]);
  return ref;
};
