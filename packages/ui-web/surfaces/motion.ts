import type { Trade } from '@app/brand';
import type { Change } from '@app/tokens';
import { animate, type MotionValue, type Transition, useMotionValue, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

export type Hue = 'coral' | 'sky' | 'mint' | 'amber' | 'pink' | 'violet' | 'own';

export const HUE_BG: Record<Hue, string> = {
  coral: 'bg-coral',
  sky: 'bg-sky',
  mint: 'bg-mint',
  amber: 'bg-amber',
  pink: 'bg-pink',
  violet: 'bg-violet',
  own: 'bg-own',
};

export const HUE_TINT: Record<Hue, string> = {
  coral: 'bg-coral-tint',
  sky: 'bg-sky-tint',
  mint: 'bg-mint-tint',
  amber: 'bg-amber-tint',
  pink: 'bg-pink-tint',
  violet: 'bg-violet-tint',
  own: 'bg-own-tint',
};

export const TRADE_HUE: Record<Trade, Hue> = {
  wiglaf: 'coral',
  web: 'sky',
  code: 'mint',
  numbers: 'amber',
  writing: 'pink',
  people: 'violet',
};

export const ofMotion = ({ delay, duration, ease }: Change, since = 0): Transition => ({
  delay: Math.max(0, delay - since) / 1000,
  duration: duration / 1000,
  ease: [...ease],
});

/** Drives a numeric MotionValue on the frame clock so it obeys reduced motion and held test clocks. */
export const useDriven = (
  target: number,
  change: Transition,
  initial = target,
  onComplete?: () => void,
): MotionValue<number> => {
  const value = useMotionValue(initial);
  const isReduced = useReducedMotion();
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;

  useEffect(() => {
    if (isReduced || change.duration === 0) {
      value.set(target);
      doneRef.current?.();
      return undefined;
    }
    const controls = animate(value, target, {
      ...change,
      onComplete: () => doneRef.current?.(),
    });
    return () => controls.stop();
  }, [value, target, isReduced, change]);

  return value;
};
