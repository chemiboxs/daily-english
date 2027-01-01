/** Any tile that can be seen whole now (the level switch and the buttons of a message are none), but not the same one twice in a row. `room` is the free space it needs above it. */
export const pickVisibleTile = (page: Element | null, last: Element | undefined, room = 0): Element | undefined => {
  if (!page) return undefined;
  const pageTop = Math.max(0, page.getBoundingClientRect().top);
  const visible = [...page.querySelectorAll('button:enabled:not([aria-pressed], [data-still])')].filter(tile => {
    const { top, bottom } = tile.getBoundingClientRect();
    return tile !== last && top >= (room > 0 ? pageTop + room : 0) && bottom <= window.innerHeight;
  });
  return visible[Math.floor(Math.random() * visible.length)];
};
