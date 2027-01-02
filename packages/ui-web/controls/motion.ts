import type { Change } from '@app/tokens';
import type { Transition } from 'motion/react';

/** Converts a token motion change (ms) into a Motion transition (s), offset from an event moment. */
export const ofMotion = ({ delay, duration, ease }: Change, since = 0): Transition => ({
  delay: Math.max(0, delay - since) / 1000,
  duration: duration / 1000,
  ease: [...ease],
});

/** Drops all duration when the person asked for less motion. */
export const orInstant = (transition: Transition, isReduced: boolean | null): Transition =>
  isReduced ? { duration: 0 } : transition;
