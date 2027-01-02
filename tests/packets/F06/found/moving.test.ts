// MOV-2: movements that are wrong, and that tests/visual/lib/movement.ts and play.ts let through. No browser: what page/measure.js would have read is written here.
import type { Page } from '@playwright/test';
import { describe, expect, it } from 'vitest';
import { type Motion, motions, THEMES } from '../../../visual/lib/drawings.ts';
import { type Moving, momentFaults, type Seen } from '../../../visual/lib/movement.ts';
import { playAndLook } from '../../../visual/lib/play.ts';

const motionOf = (id: string): Motion => {
  const found = motions.find((motion) => motion.id === id);
  if (!found) throw new Error(`motion.json has no "${id}"`);
  return found;
};
const there: Moving = { shown: true, opacity: 1, text: '', x: 0, y: 0, sx: 1, sy: 1, turn: 0 };
const only = (id: string, els: string[], props?: string[]): Motion => {
  const motion = motionOf(id);
  return {
    ...motion,
    tracks: motion.tracks.filter(({ el, prop }) => els.includes(el) && (!props || props.includes(prop))),
  };
};

describe('a part of a group', () => {
  const bars = only('chart-draws', ['bar*']);
  const LAST = 720;
  it('is looked at when it is named bar0', () => {
    expect(momentFaults(bars, LAST, 'dark', { bar0: [{ ...there, sy: 0.2 }] })).not.toEqual([]);
  });
  // Any name that begins with "bar" counts as one of the group, and only one that ends in a number is looked at.
  it.each(['bar-0', 'bar-first', 'barchart'])('is looked at, or named as wrong, when it is called %s', (name) => {
    expect(momentFaults(bars, LAST, 'dark', { [name]: [{ ...there, sy: 0.2 }] })).not.toEqual([]);
  });
});

describe('a color', () => {
  const ground = only('window-opens', ['window'], ['fill']);
  const LAST = 360;
  const numbers = {
    dark: { pane: [18, 19, 23, 255], panel: [25, 27, 32, 255] },
    light: { pane: [244, 245, 248, 255], panel: [255, 255, 255, 255] },
  };
  const ends = ground.tracks.at(-1)?.to === '$pane' ? 'pane' : 'panel';
  const begins = ends === 'pane' ? 'panel' : 'pane';
  const faultsIn = (fill: number[], theme: 'dark' | 'light'): string[] =>
    momentFaults(ground, LAST, theme, { window: [{ ...there, fill }] });
  it('at the end of its way passes', () => {
    for (const theme of THEMES) expect(faultsIn(numbers[theme][ends], theme)).toEqual([]);
  });
  // 13 of 255 may be between two colors on their way. Here the whole way is 11 long.
  it('that never leaves for its way is found, in one theme at least', () => {
    expect(THEMES.flatMap((theme) => faultsIn(numbers[theme][begins], theme))).not.toEqual([]);
  });
  // rgb() and colorOff look at red, green and blue, and not at how solid it is.
  it('that is 92% see-through, where a solid one is drawn, is found', () => {
    expect(faultsIn([...numbers.dark[ends].slice(0, 3), 20], 'dark')).not.toEqual([]);
  });
  // measure.moving reads a color as red, green, blue and alpha out of 255. Alpha 1 is 1/255 solid, not 1.
  it('that is 1 of 255 solid, where a solid one is drawn, is found', () => {
    const closing = only('task-closes', ['window'], ['fill']);
    expect(momentFaults(closing, 260, 'light', { window: [{ ...there, fill: [255, 255, 255, 1] }] })).not.toEqual([]);
  });
});

/** A page that only answers: what it holds at each moment, and where the pointer was sent. */
const fakePage = (moments: Seen[]) => {
  const pointer: [number, number][] = [];
  const left = [...moments];
  const page = {
    evaluate: async (_: unknown, arg?: unknown) => (arg === undefined ? left.shift() : undefined),
    mouse: {
      move: async (x: number, y: number) => void pointer.push([x, y]),
      down: async () => {},
      up: async () => {},
    },
    locator: () => ({ first: () => ({ hover: async () => {} }) }),
  };
  return { page: page as unknown as Page, pointer };
};
// play.mjs says nothing of x, so the part stands still there. It may not come from 200 px away.
it('a page that only fades in the drawing, and also slides in from 200 px away, is found', async () => {
  const fade = only('page-change', ['old-page']);
  const wants = fade.shots.map((ms) => momentFaults(fade, ms, 'dark', { 'old-page': [{ ...there, opacity: 9 }] }));
  const opacities = wants.map((faults) => Number(/should be ([\d.]+)/.exec(faults.join())?.[1] ?? 0));
  const slides = opacities.map((opacity, i): Seen => ({ 'old-page': [{ ...there, opacity, x: i * 50 }] }));
  const still = opacities.map((opacity): Seen => ({ 'old-page': [{ ...there, opacity }] }));
  expect(await playAndLook(fakePage(still).page, fade, 'dark', [])).toEqual([]);
  expect(await playAndLook(fakePage(slides).page, fade, 'dark', [])).not.toEqual([]);
});
// The left bar stands in that very corner, from 0,0 on. So it never hears that the pointer left, and the honest movement "bar-folds" can't pass.
it('the pointer leaves the left bar when a step says so', async () => {
  const folds = motionOf('bar-folds');
  const { page, pointer } = fakePage(folds.shots.map(() => ({})));
  await playAndLook(page, folds, 'dark', [{ at: 0, leave: 'bar' }]);
  expect(pointer).toHaveLength(1);
  const [x = 0, y = 0] = pointer[0] ?? [];
  const isOnBar = x >= 0 && x < 232 && y >= 0 && y < 900;
  expect(isOnBar).toBe(false);
});
