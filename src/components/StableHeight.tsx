import React, { useLayoutEffect, useRef } from 'react';

/**
 * Never gets lower while it is on the screen. When the page gets shorter than the place it is scrolled to,
 * the browser moves it, so a short question after a long one made the page jump.
 */
export const StableHeight: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    let highest = 0;
    const keep = () => {
      highest = Math.max(highest, inner.offsetHeight);
      outer.style.minHeight = `${highest}px`;
    };
    // Another width, or the keyboard of a phone: everything has a new height
    const startAgain = () => {
      highest = 0;
      keep();
    };

    keep();
    const observer = new ResizeObserver(keep);
    observer.observe(inner);
    window.addEventListener('resize', startAgain);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', startAgain);
    };
  }, []);

  return (
    <div ref={outerRef}>
      <div ref={innerRef} className="flow-root">
        {children}
      </div>
    </div>
  );
};
