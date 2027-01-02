import { brand, type Trade } from '@app/brand';
import type { Change } from '@app/tokens';
import { Easing, type WithTimingConfig } from 'react-native-reanimated';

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
