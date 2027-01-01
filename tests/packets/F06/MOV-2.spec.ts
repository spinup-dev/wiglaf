// MOV-2: the web's movement check can tell right from wrong. drawn/ is a small sample that really moves, in each of the three ways a page can.
import { expect, test } from '@playwright/test';
import { type Motion, motions, THEMES } from '../../visual/lib/drawings.ts';
import { type Moving, momentFaults, withAbsent } from '../../visual/lib/movement.ts';
import { addHold } from '../../visual/lib/pages.ts';
import { movementFaults } from '../../visual/lib/play.ts';
import {
  idOf,
  MOVEMENTS,
  PLANTED,
  PLANTS,
  type Plant,
  PRESSED,
  pressedIdOf,
  tracksOf,
  UNNAMED,
  unnamedIdOf,
  WAYS,
} from './drawn/sample.ts';

const motionOf = (id: string): Motion => {
  const found = motions.find((motion) => motion.id === id);
  if (!found) throw new Error(`motion.json has no "${id}"`);
  return found;
};
/** The real numbers of a movement, held against what the sample does under another name. */
const asSample = (movement: string, id: string): Motion => ({ ...motionOf(movement), id });

test.describe('MOV-2', () => {
  test('the sample moves everything that a movement on the web can move', () => {
    const propsOf = (some: Motion[]): string[] =>
      [...new Set(some.flatMap((motion) => tracksOf(motion).map((track) => track.prop)))].sort();
    expect(propsOf(MOVEMENTS.map(motionOf))).toEqual(propsOf(motions.filter((motion) => motion.on !== 'phone')));
  });

  for (const movement of MOVEMENTS)
    for (const way of WAYS)
      test(`${movement} passes, moved by ${way}`, async ({ browser }) => {
        const motion = asSample(movement, idOf(movement, way));
        for (const theme of THEMES) expect(await movementFaults(browser, motion, theme)).toEqual([]);
      });
  for (const way of WAYS)
    test(`${PRESSED} passes after a real press, moved by ${way}`, async ({ browser }) => {
      const motion = asSample(PRESSED, pressedIdOf(PRESSED, way));
      for (const theme of THEMES) expect(await movementFaults(browser, motion, theme)).toEqual([]);
    });

  for (const plant of Object.keys(PLANTS) as Plant[])
    for (const [i, movement] of PLANTED[plant].entries()) {
      const way = WAYS[i % WAYS.length] ?? 'frames';
      test(`${movement} fails: ${plant}, moved by ${way}`, async ({ browser }) => {
        const motion = asSample(movement, idOf(movement, way, plant));
        for (const theme of THEMES) {
          const faults = await movementFaults(browser, motion, theme);
          expect(faults).toContainEqual(expect.stringMatching(new RegExp(`^${theme}, at -?\\d+ ms .+ should be `)));
        }
      });
    }

  for (const [movement, el] of Object.entries(UNNAMED))
    test(`${movement} fails when a part has no data-move, and the words say so`, async ({ browser }) => {
      const faults = await movementFaults(browser, asSample(movement, unnamedIdOf(movement)), 'dark');
      const name = el.replace('*', '0');
      expect(faults).toContainEqual(expect.stringContaining(`data-move="${name}"`));
    });
});

test.describe('MOV-2, how far away a part may be', () => {
  const motion = motionOf('page-change');
  const LAST = 240;
  const there: Moving = { shown: true, opacity: 1, text: '', x: 0, y: 0, sx: 1, sy: 1, turn: 0 };
  /** The end of a page change: the new page stands still and the old one is gone. */
  const faultsWith = (change: { y?: number; opacity?: number }): string[] =>
    momentFaults(motion, LAST, 'dark', {
      'old-page': [{ ...there, opacity: 0 }],
      'new-bar': [there],
      'new-page': [{ ...there, ...change }],
    });

  for (const [what, change] of [
    ['nothing', {}],
    ['1.9 px', { y: 1.9 }],
    ['1.9 px the other way', { y: -1.9 }],
    ['4% of see-through', { opacity: 0.96 }],
  ] as const)
    test(`${what} passes`, () => {
      expect(faultsWith(change)).toEqual([]);
    });
  for (const [what, change] of [
    ['2.2 px', { y: 2.2 }],
    ['2.2 px the other way', { y: -2.2 }],
    ['6% of see-through', { opacity: 0.94 }],
  ] as const)
    test(`${what} fails`, () => {
      expect(faultsWith(change)).toEqual([expect.stringContaining('new-page')]);
    });
  test('a part that is there twice fails when only one of them is right', () => {
    const faults = momentFaults(motion, LAST, 'dark', {
      'old-page': [{ ...there, opacity: 0 }],
      'new-bar': [there],
      'new-page': [there, { ...there, y: 6 }],
    });
    expect(faults).toEqual([expect.stringContaining('new-page')]);
  });
  test('what stands in something unseen may be away, and only then', () => {
    const all = motionOf('button');
    const button = { ...all, tracks: all.tracks.filter(({ el }) => el === 'busy' || el === 'ring') };
    const ring = (inside: string[]): Moving => ({ ...there, turn: 200 / 3.6, inside });
    const atRest = {
      button: [there],
      label: [there],
      busy: [{ ...there, opacity: 0 }],
      done: [{ ...there, opacity: 0 }],
    };
    const ofRing = (inside: string[]): string[] => {
      const [now = {}] = withAbsent([atRest, { ...atRest, ring: [ring(inside)] }]);
      return momentFaults(button, 2400, 'dark', now).filter((fault) => fault.includes('ring'));
    };
    expect(ofRing(['busy', 'button'])).toEqual([]);
    expect(ofRing(['button'])).toEqual([expect.stringContaining("ring isn't there")]);
  });
  test('a ring that went round more than once and a half is where it should be', () => {
    const ring: Motion = {
      ...motion,
      tracks: [{ el: 'ring', prop: 'turn', from: 0, to: 720, at: 0, for: 720, ease: 'steady' }],
    };
    // A browser says 600 degrees as -120: the same place, twice round less.
    for (const [ms, turn] of [
      [90, 90],
      [300, -60],
      [500, 140],
      [600, -120],
    ] as const)
      expect(momentFaults(ring, ms, 'dark', { ring: [{ ...there, turn }] })).toEqual([]);
    expect(momentFaults(ring, 600, 'dark', { ring: [{ ...there, turn: -100 }] })).toHaveLength(1);
  });
});

/** A machine with much to do takes its time between two steps. None of it may count. */
const WAIT = 150;
const STARTS = {
  'a transition': () => {
    const box = document.getElementById('box');
    if (!box) return;
    box.style.transition = 'opacity 200ms linear';
    box.style.opacity = '1';
  },
  'a Web Animation': () => {
    document.getElementById('box')?.animate({ opacity: [0, 1] }, { duration: 200, fill: 'both' });
  },
  'a movement frame by frame': () => {
    const box = document.getElementById('box');
    const began = performance.now();
    const step = (now: number): void => {
      if (box) box.style.opacity = String(Math.min(1, (now - began) / 200));
      if (now - began < 200) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  'a movement with a timer': () => {
    const box = document.getElementById('box');
    const began = Date.now();
    const timer = setInterval(() => {
      if (box) box.style.opacity = String(Math.min(1, (Date.now() - began) / 200));
      if (Date.now() - began >= 200) clearInterval(timer);
    }, 10);
  },
};
test.describe('MOV-2, the clock is held', () => {
  for (const [what, start] of Object.entries(STARTS))
    test(`${what} is half way at half time, on a slow machine too`, async ({ page }) => {
      await addHold(page);
      await page.route('http://sample.test/', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><div id="box" style="opacity: 0; width: 40px; height: 40px; background: #888">.</div>',
        }),
      );
      await page.goto('http://sample.test/');
      const opacity = (): Promise<number> =>
        page.locator('#box').evaluate((el) => Number(getComputedStyle(el).opacity));
      await page.evaluate(() => window.hold.to(40));
      await page.evaluate(start);
      await page.waitForTimeout(WAIT);
      await page.evaluate(() => window.hold.to(140));
      expect(await opacity()).toBeCloseTo(0.5, 1);
      await page.waitForTimeout(WAIT);
      expect(await opacity()).toBeCloseTo(0.5, 1);
      await page.evaluate(() => window.hold.to(240));
      expect(await opacity()).toBe(1);
    });
});
