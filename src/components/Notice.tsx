import React, { useEffect } from 'react';

const SHOWN_FOR = 4000;

/** Says that something was done, for a few seconds. */
export const Notice: React.FC<{ text: string; onEnd: () => void }> = ({ text, onEnd }) => {
  useEffect(() => {
    const timer = setTimeout(onEnd, SHOWN_FOR);
    return () => clearTimeout(timer);
    // One message, one timer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <p
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-6 z-[120] mx-auto w-fit rounded-2xl bg-bar px-5 py-3 text-center text-[17px] font-bold text-on-bar shadow-lg"
    >
      {text}
    </p>
  );
};
