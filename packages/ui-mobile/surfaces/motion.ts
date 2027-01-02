import { brand, type Trade } from '@app/brand';
import type { Change } from '@app/tokens';
import { Easing, type WithTimingConfig } from 'react-native-reanimated';

export type Hue = 'coral' | 'sky' | 'mint' | 'amber' | 'pink' | 'violet' | 'own';

/** Each hue's class for a solid mark, and for the tint behind it. */
const HUE_CLASS: Record<Hue, { bg: string; tint: string }> = {
  coral: { bg: 'bg-coral', tint: 'bg-coral-tint' },
  sky: { bg: 'bg-sky', tint: 'bg-sky-tint' },
  mint: { bg: 'bg-mint', tint: 'bg-mint-tint' },
  amber: { bg: 'bg-amber', tint: 'bg-amber-tint' },
  pink: { bg: 'bg-pink', tint: 'bg-pink-tint' },
  violet: { bg: 'bg-violet', tint: 'bg-violet-tint' },
  own: { bg: 'bg-own', tint: 'bg-own-tint' },
};

export const hueBg = (hue: Hue): string => HUE_CLASS[hue].bg;
export const hueTint = (hue: Hue): string => HUE_CLASS[hue].tint;

/** The hue of each helper. The one of the product itself takes its name from brand. */
export const TRADE_HUE = {
  [brand.written]: 'coral',
  web: 'sky',
  code: 'mint',
  numbers: 'amber',
  writing: 'pink',
  people: 'violet',
} as Record<Trade, Hue>;

/** No time at all: a part that is already where it belongs. */
export const STILL: WithTimingConfig = { duration: 0 };

/** One change from design/motion.json as Reanimated takes it. `since` is the moment it counts from. */
export const timingOf = (change: Change, since = 0): WithTimingConfig => ({
  duration: change.duration,
  delay: Math.max(0, change.delay - since),
  easing: Easing.bezier(...change.ease),
});
