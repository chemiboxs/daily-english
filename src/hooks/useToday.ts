import { useEffect, useState } from 'react';
import { getToday } from '../progress/progress';

/** Draws the page again when a new day begins: the app can stay open overnight. */
export const useToday = (): void => {
  const [, setDay] = useState(getToday);
  useEffect(() => {
    const check = () => setDay(getToday());
    const timer = window.setInterval(check, 60_000);
    // After sleep the timer may be late
    window.addEventListener('focus', check);
    // The page may be shown again without getting the focus
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
};
