import type { Trade } from '@app/brand';
import { brand } from '@app/brand';

export type Hue = 'coral' | 'sky' | 'mint' | 'amber' | 'pink' | 'violet' | 'own';

export const HUE_CHIP: Record<Hue, { box: string; dot: string }> = {
  coral: { box: 'bg-coral-tint text-coral-text', dot: 'bg-coral' },
  sky: { box: 'bg-sky-tint text-sky-text', dot: 'bg-sky' },
  mint: { box: 'bg-mint-tint text-mint-text', dot: 'bg-mint' },
  amber: { box: 'bg-amber-tint text-amber-text', dot: 'bg-amber' },
  pink: { box: 'bg-pink-tint text-pink-text', dot: 'bg-pink' },
  violet: { box: 'bg-violet-tint text-violet-text', dot: 'bg-violet' },
  own: { box: 'bg-own-tint text-own-text', dot: 'bg-own' },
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

export const HUE_BADGE: Record<Hue, string> = {
  coral: 'bg-coral text-on-coral',
  sky: 'bg-sky text-on-hue',
  mint: 'bg-mint text-on-hue',
  amber: 'bg-amber text-on-hue',
  pink: 'bg-pink text-on-hue',
  violet: 'bg-violet text-on-hue',
  own: 'bg-own text-on-hue',
};

export const TRADE_HUE: Record<Trade, Hue> = {
  [brand.written]: 'coral',
  web: 'sky',
  code: 'mint',
  numbers: 'amber',
  writing: 'pink',
  people: 'violet',
};
