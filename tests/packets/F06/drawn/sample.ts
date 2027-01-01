// What the sample moves, and how it's wrong on purpose. MOV-2.spec.ts and drawn.tsx both read this, so neither holds a name of its own.
import type { Motion, Track } from '../../../visual/lib/drawings.ts';

/** A track of motion.json that changes a text also says how that text is written. */
export type Move = Track & { as?: string; digits?: number };

/** The three ways in which a page can move something. */
export const WAYS = ['transitions', 'animations', 'frames'] as const;
export type Way = (typeof WAYS)[number];

/** Between them they use every property that a movement on the web has. MOV-2.spec.ts counts them. */
export const MOVEMENTS = [
  'window-opens',
  'page-change',
  'panel-opens',
  'chat-beside',
  'step-done',
  'yes-pressed',
  'choose',
  'limit',
  'chart-draws',
  'menu',
  'button',
] as const;

const PLACES = new Set(['x', 'y', 'left', 'top']);
/** How much of its way a part has gone when it jumps to the end. */
const SHORT = 0.8;
const jump = (track: Move): Move[] => {
  const { from, to, at } = track;
  if (typeof from !== 'number' || typeof to !== 'number' || !track.for) return [track];
  const stop = from + (to - from) * SHORT;
  return [
    { ...track, to: stop },
    { ...track, from: to, at: at + track.for, for: 0 },
  ];
};
const fromTheOtherSide = (track: Move): Move => {
  const { from, to, prop } = track;
  return PLACES.has(prop) && typeof from === 'number' && typeof to === 'number'
    ? { ...track, from: 2 * to - from }
    : track;
};
/** The four faults of the rule. Each turns an honest track into a wrong one. */
export const PLANTS = {
  '40% slower': (track) => [{ ...track, at: track.at > 0 ? track.at * 1.4 : track.at, for: track.for * 1.4 }],
  'from the wrong side': (track) => [fromTheOtherSide(track)],
  'jumps at the end': jump,
  '60 ms late': (track) => [{ ...track, at: track.at + 60 }],
} satisfies Record<string, (track: Move) => Move[]>;
export type Plant = keyof typeof PLANTS;

/** Which movements are played wrong. From the wrong side only makes sense where something changes its place. */
export const PLANTED: Record<Plant, readonly (typeof MOVEMENTS)[number][]> = {
  '40% slower': ['window-opens', 'panel-opens', 'choose', 'menu'],
  'from the wrong side': ['window-opens', 'chat-beside', 'choose'],
  'jumps at the end': ['window-opens', 'panel-opens', 'step-done', 'chart-draws'],
  '60 ms late': ['window-opens', 'panel-opens', 'choose', 'menu'],
};

/** The hand of the demo isn't a part of the app. */
export const tracksOf = (motion: Pick<Motion, 'tracks'>): Move[] =>
  motion.tracks.filter((track) => !track.el.startsWith('demo-'));

/** An id that motion.json doesn't have, so it can't get in the way of a real movement. */
export const idOf = (movement: string, way: Way, what: Plant | 'honest' = 'honest'): string =>
  `sample: ${movement}, ${way}, ${what}`;
/** The same movement, with no data-move on one of its parts. */
export const unnamedIdOf = (movement: string): string => `sample: ${movement}, one part without data-move`;
/** The same movement, started by a real press on a button. */
export const pressedIdOf = (movement: string, way: Way): string => `sample: ${movement}, ${way}, after a press`;
/** Started by a press, so nothing in it may happen before 0. */
export const PRESSED = 'menu';
/** Each has one part that isn't named: a part of its own, and one of a group. */
export const UNNAMED = { menu: 'menu', 'chart-draws': 'bar*' } as const;
