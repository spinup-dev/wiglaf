export type Box = Pick<DOMRect, 'left' | 'top' | 'bottom' | 'width'>;
export type Size = { width: number; height: number };
/** `most` is how high it may be there. Past that it scrolls. */
export type Standing = { left: number; top: number; most: number; isUp: boolean };

/** What stays free between it and the edge of the window, in px. */
export const EDGE = 8;

/**
 * Where a small window stands: at its place, in the middle of it. Without room there it goes to the other side of what
 * opened it, when that has more. It never leaves the window to the side.
 */
export const standAt = (place: Box, opener: Pick<Box, 'top' | 'bottom'>, own: Size, room: Size): Standing => {
  const isWrittenUp = place.top < opener.top;
  const across = opener.top + opener.bottom - place.top;
  const down = isWrittenUp ? across : place.top;
  const up = isWrittenUp ? place.top : across;
  const below = Math.max(0, room.height - EDGE - down);
  const above = Math.max(0, up - EDGE);
  const isUp = isWrittenUp ? own.height <= above || above >= below : own.height > below && above > below;
  const left = place.left + (place.width - own.width) / 2;
  return {
    isUp,
    most: isUp ? above : below,
    top: isUp ? up - Math.min(own.height, above) : down,
    left: Math.max(EDGE, Math.min(left, room.width - EDGE - own.width)),
  };
};
