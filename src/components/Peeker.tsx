import React, { useEffect, useRef, useState } from 'react';
import { pickVisibleTile } from '../utils/visibleTile';

/** So long nothing happens before it looks out, and so long it waits before it comes again. */
const QUIET_MS = 10_000;
const AGAIN_MS = 32_000;
const WIDTH = 60;
const HEIGHT = 40;
/** Keeps it away from the round corners of a tile. */
const CORNER = 18;

const ACTIONS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove', 'scroll'] as const;

const BODY = 'M8 44C6 34 7 24 11 18l-1-5 5 1c2-3 4-4 6-5l2-4 4 3h6l4-3 2 4c2 1 4 2 6 5l5-1-1 5c4 6 5 16 3 26Z';
/** Like those of a tiger: on the forehead and from both sides. */
const STRIPES =
  'M28.4 6h3.2L30 15ZM23.5 6.5l3 .5 1 6ZM36.5 6.5l-3 .5-1 6Z' +
  'M5 21l8-1.5-7 5ZM5 27.5l10 1-10 3ZM5 34l14-.5L5 38ZM55 21l-8-1.5 7 5ZM55 27.5l-10 1 10 3ZM55 34l-14-.5L55 38Z';

const Eye: React.FC<{ x: number; className: string }> = ({ x, className }) => (
  <g className={className} style={{ transformOrigin: `${x}px 20px` }}>
    <circle cx={x} cy="20" r="8" className="fill-[rgb(var(--peeker-eye))] stroke-[rgb(var(--peeker-outline))]" strokeWidth="1.5" />
    <g className="peeker-look">
      <circle cx={x} cy="21" r="3.8" className="fill-[rgb(var(--peeker-pupil))]" />
      <circle cx={x + 1.4} cy="19.4" r="1.3" className="fill-[rgb(var(--peeker-eye))]" />
    </g>
  </g>
);

/** A small creature in the quiet colors of the theme that looks out from behind a tile and blinks when nothing happens. `pageRef` must be `relative`. */
export const Peeker: React.FC<{ pageRef: React.RefObject<HTMLElement> }> = ({ pageRef }) => {
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const last = useRef<Element>();

  useEffect(() => {
    let timer = 0;
    const wait = (time: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(lookOut, time);
    };
    const lookOut = () => {
      wait(AGAIN_MS);
      const page = pageRef.current;
      const tile = pickVisibleTile(page, last.current, HEIGHT);
      if (!page || !tile || document.hidden || document.querySelector('[aria-modal="true"]')) return;
      last.current = tile;
      const [outer, inner] = [page.getBoundingClientRect(), tile.getBoundingClientRect()];
      setPlace({
        left: inner.left - outer.left + CORNER + Math.random() * Math.max(0, inner.width - WIDTH - 2 * CORNER),
        top: inner.top - outer.top - HEIGHT,
      });
    };
    const startAgain = () => wait(QUIET_MS);
    const hide = () => setPlace(null);
    startAgain();
    ACTIONS.forEach(action => window.addEventListener(action, startAgain, { capture: true, passive: true }));
    window.addEventListener('resize', hide);
    return () => {
      clearTimeout(timer);
      ACTIONS.forEach(action => window.removeEventListener(action, startAgain, { capture: true }));
      window.removeEventListener('resize', hide);
    };
  }, [pageRef]);

  if (!place) return null;
  return (
    <div aria-hidden="true" data-peeker className="pointer-events-none absolute z-10" style={{ ...place, width: WIDTH, height: HEIGHT }}>
      {/* Its lower edge is the upper edge of the tile, so the creature seems to stand behind it */}
      <div className="h-full overflow-hidden">
        <svg
          viewBox="0 0 60 40"
          width={WIDTH}
          height={HEIGHT}
          className="peeker-body"
          onAnimationEnd={event => event.target === event.currentTarget && setPlace(null)}
        >
          <g className="stroke-[rgb(var(--peeker-outline))]" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 9C20 5 17 3 14 3M38 9c2-4 5-6 8-6" fill="none" />
            <circle cx="13" cy="3.4" r="2.4" className="fill-[rgb(var(--peeker-body))]" />
            <circle cx="47" cy="3.4" r="2.4" className="fill-[rgb(var(--peeker-body))]" />
            <path d={BODY} className="fill-[rgb(var(--peeker-body))]" />
            <clipPath id="peeker-shape">
              <path d={BODY} />
            </clipPath>
            <path d={STRIPES} clipPath="url(#peeker-shape)" stroke="none" className="fill-[rgb(var(--peeker-stripe))]" />
            <path d={BODY} fill="none" />
          </g>
          <Eye x={21} className="peeker-blink" />
          <Eye x={39} className="peeker-wink" />
          <path d="M25 32c3 3.4 7 3.4 10 0" fill="none" className="stroke-[rgb(var(--peeker-outline))]" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M29 33.8v2.6h2.6v-2.7" className="fill-[rgb(var(--peeker-eye))] stroke-[rgb(var(--peeker-outline))]" strokeWidth="1" strokeLinejoin="round" />
        </svg>
      </div>
      {/* The paws hold on to the edge */}
      <svg viewBox="0 0 60 10" width={WIDTH} height={10} className="peeker-paws absolute left-0 top-full -mt-[5px]">
        <g className="fill-[rgb(var(--peeker-body))] stroke-[rgb(var(--peeker-outline))]" strokeWidth="1.5">
          <rect x="4" y="1" width="12" height="8" rx="4" />
          <rect x="44" y="1" width="12" height="8" rx="4" />
          <path d="M8 5.5v3M12 5.5v3M48 5.5v3M52 5.5v3" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};
