import { themes } from '@app/tokens';
import type { Drawing, Layer, Shape } from './shape.ts';

/** What a helper is good at. It gives the color and the sign on the shield. */
export type Trade = 'wiglaf' | 'web' | 'code' | 'numbers' | 'writing' | 'people';
export type Mood = 'smile' | 'oh';
export type Figure = {
  trade: Trade;
  size: number;
  theme: 'light' | 'dark';
  /** Where it looks: [right, down], up to about 3. */
  look?: readonly [number, number];
  /** It can't see. Never for anything else. */
  shut?: boolean;
  mood?: Mood;
  /** Left out by itself under 34 px. */
  shield?: boolean;
};
const HUE = {
  wiglaf: 'coral',
  web: 'sky',
  code: 'mint',
  numbers: 'amber',
  writing: 'pink',
  people: 'violet',
} as const satisfies Record<Trade, string>;
const SHIELD_FROM = 34;
const BODY = 'M8 70V34a24 24 0 0 1 48 0v36z';
const colors = themes.dark;
const PUPIL = colors['on-hue'];
const WHITE = colors.white;
const round = { strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;

const path = (d: string, at: Shape['at'], layer: Layer): Shape => ({ tag: 'path', at: { d, ...at }, layer });
const SIGN: Record<Trade, Shape[]> = {
  wiglaf: [{ tag: 'circle', at: { cx: 46, cy: 53, r: 3.6, fill: WHITE }, layer: 'shield' }],
  web: [path('M46 46.5l2.6 6.5-2.6 6.5-2.6-6.5z', { fill: WHITE }, 'shield')],
  code: [
    path(
      'M43.4 49.6l-3.4 3.4 3.4 3.4M48.6 49.6l3.4 3.4-3.4 3.4',
      { stroke: WHITE, strokeWidth: 2.3, ...round },
      'shield',
    ),
  ],
  numbers: [
    path(
      'M41.6 56.5v-3M46 56.5v-7M50.4 56.5v-4.6',
      { stroke: WHITE, strokeWidth: 2.6, strokeLinecap: 'round' },
      'shield',
    ),
  ],
  writing: [
    path(
      'M46 47l3.6 5.4-3.6 6.4-3.6-6.4z',
      { fill: 'none', stroke: WHITE, strokeWidth: 2.1, strokeLinejoin: 'round' },
      'shield',
    ),
    path('M46 53.4v4', { stroke: WHITE, strokeWidth: 1.8 }, 'shield'),
  ],
  people: [path('M41 49.6h10v6h-5.6l-2.6 2.6v-2.6H41z', { fill: WHITE }, 'shield')],
};

type Paint = { base: string; light: string; deep: string };
const body = ({ light, deep }: Paint): Shape[] => [
  path(BODY, { fill: 'url(#body)' }, 'body'),
  { ...path('M6 8h52v17.5H6z', { fill: deep, opacity: 0.92 }, 'body'), clip: true },
  { ...path('M6 25.5h52v3.1H6z', { fill: light }, 'body'), clip: true },
  { ...path('M30 25.5h4l.9 15.2a2.9 2.9 0 0 1-5.8 0z', { fill: light }, 'body'), clip: true },
  { ...path('M30.6 8h2.8v18h-2.8z', { fill: light, opacity: 0.55 }, 'body'), clip: true },
  { tag: 'rect', at: { x: 2.6, y: 55, width: 12.6, height: 15, rx: 6.3, fill: deep }, layer: 'body' },
];
const STEP = 0.85;
const eyes = ({ shut, look = [0, 0] }: Figure): Shape[] => {
  if (shut)
    return [
      path(
        'M16.5 36q4.5 4 9 0M38.5 36q4.5 4 9 0',
        { stroke: PUPIL, strokeWidth: 2.8, fill: 'none', strokeLinecap: 'round' },
        'shut',
      ),
    ];
  const places = [21.5, 42.5];
  return [
    ...places.map(
      (cx): Shape => ({ tag: 'ellipse', at: { cx, cy: 36, rx: 5.9, ry: 6.9, fill: WHITE }, layer: 'open' }),
    ),
    ...places.map(
      (cx): Shape => ({
        tag: 'circle',
        at: { cx: cx + look[0] * STEP, cy: 36.4 + look[1] * STEP, r: 3.3, fill: PUPIL },
        layer: 'eyes',
      }),
    ),
  ];
};
const mouth = (mood: Mood | undefined, hasShield: boolean): Shape[] => {
  if (mood === 'smile')
    return [
      path(
        `M${hasShield ? 20 : 28} 49.5q4 3.6 8 0`,
        { stroke: PUPIL, strokeWidth: 2.4, fill: 'none', strokeLinecap: 'round' },
        'mouth',
      ),
    ];
  return mood === 'oh'
    ? [{ tag: 'ellipse', at: { cx: hasShield ? 24 : 32, cy: 51, rx: 2.4, ry: 2.8, fill: PUPIL }, layer: 'mouth' }]
    : [];
};
const shield = (trade: Trade, { light, deep }: Paint, rim: string): Shape[] => [
  ...(
    [
      [13.6, rim],
      [11.4, light],
      [8.6, deep],
    ] as const
  ).map(([r, fill]): Shape => ({ tag: 'circle', at: { cx: 46, cy: 53, r, fill }, layer: 'shield' })),
  ...SIGN[trade].map((shape) => ({ ...shape, at: { ...shape.at } })),
];

export const figure = (f: Figure): Drawing => {
  const hue = HUE[f.trade];
  const paint: Paint = { base: colors[hue], light: colors[`${hue}-light`], deep: colors[`${hue}-deep`] };
  const hasShield = f.shield ?? f.size >= SHIELD_FROM;
  const rim = f.theme === 'dark' ? colors['on-hue'] : WHITE;
  return {
    viewBox: '0 4 64 62',
    clip: BODY,
    gradient: [paint.light, paint.base],
    shapes: [
      ...body(paint),
      ...eyes(f),
      ...mouth(f.mood, hasShield),
      ...(hasShield ? shield(f.trade, paint, rim) : []),
    ],
  };
};
