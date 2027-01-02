import { curves, movements, times, transition } from '@app/tokens';
import { animate, type PanInfo, useMotionValue, useReducedMotion } from 'motion/react';
import { type MouseEvent, useEffect, useRef, useState } from 'react';

/** Calls `onEnd` once, after `ms` on show. Held, the time stands still, and then goes on with what was left. */
export const useTimeOnShow = (ms: number, isHeld: boolean, onEnd: (() => void) | undefined): void => {
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  const leftRef = useRef(ms);
  const hasEnd = Boolean(onEnd);

  useEffect(() => {
    leftRef.current = ms;
  }, [ms]);

  useEffect(() => {
    if (!hasEnd || isHeld || ms <= 0 || leftRef.current <= 0) return undefined;
    const since = performance.now();
    const timer = window.setTimeout(() => {
      leftRef.current = 0;
      endRef.current?.();
    }, leftRef.current);
    return () => {
      window.clearTimeout(timer);
      if (leftRef.current > 0) leftRef.current = Math.max(1, leftRef.current - (performance.now() - since));
    };
  }, [hasEnd, isHeld, ms]);
};

const fingerOfToast = () => {
  const { finger } = movements.toast;
  if (!finger) throw new Error("design/motion.json doesn't say how a toast follows the finger");
  return finger;
};
const FINGER = fingerOfToast();
/** The way it comes up is the way it goes down. Past this much of it, letting go sends it away. */
const AWAY_PAST = Number(transition('toast', 'first', 'y').from) * FINGER.leavesPast;
const BACK = { duration: times.press / 1000, ease: [...curves.arrive] } as const;

/** A toast that sticks to the finger on its way down, and goes back when it's let go too early. */
export const useSwipeDown = (onAway: (() => void) | undefined) => {
  const y = useMotionValue(0);
  const isReduced = useReducedMotion();
  const [isSwiped, setIsSwiped] = useState(false);
  const startRef = useRef(0);
  const hasMovedRef = useRef(false);

  const back = () => {
    if (isReduced) y.set(0);
    else animate(y, 0, BACK);
  };
  const handlers = {
    onPointerDownCapture: () => {
      hasMovedRef.current = false;
    },
    onPanStart: () => {
      hasMovedRef.current = true;
      y.stop();
      startRef.current = y.get();
      setIsSwiped(true);
    },
    onPan: (_: PointerEvent, { offset }: PanInfo) => {
      const way = startRef.current + offset.y;
      y.set(way * (way > 0 ? FINGER.follows : (FINGER.against ?? 0)));
    },
    onPanEnd: (event: PointerEvent, { velocity }: PanInfo) => {
      setIsSwiped(false);
      const isFar = y.get() > AWAY_PAST || (y.get() > 0 && velocity.y > FINGER.leavesAt);
      if (onAway && isFar && event.type !== 'pointercancel') onAway();
      else back();
    },
    /** The finger is still on Undo when a swipe that began there ends. That isn't a press. The keyboard's has no detail. */
    onClickCapture: (event: MouseEvent) => {
      if (hasMovedRef.current && event.detail > 0) event.stopPropagation();
    },
  };
  return { y, isSwiped, handlers };
};
