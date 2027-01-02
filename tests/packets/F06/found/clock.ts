// The held clock and what the movement check reads, tried in a real browser.
import type { Page } from '@playwright/test';
import { motions } from '../../../visual/lib/drawings.ts';
import { momentFaults } from '../../../visual/lib/movement.ts';
import { playAndLook } from '../../../visual/lib/play.ts';
import { type Case, small } from './made.ts';

const BOX = '<div id="box" style="opacity: 0; width: 40px; height: 40px; background: #888">.</div>';
type Step = { at: number; do?: () => void; opacity?: number };
const take = async (page: Page, { at, do: run, opacity }: Step): Promise<string[]> => {
  await page.evaluate((ms) => window.hold.to(ms), at);
  const now = await page.locator('#box').evaluate((el) => Number(getComputedStyle(el).opacity));
  if (run) await page.evaluate(run);
  return opacity === undefined || Math.abs(now - opacity) <= 0.05
    ? []
    : [`at ${at} ms it's ${now}, should be ${opacity}`];
};
/** Does things at moments of the held clock, and says where the box is not as it should be. */
const held = (steps: Step[], css = '') =>
  small(
    `<style>@keyframes come { from { opacity: 0 } to { opacity: 1 } } ${css}</style>${BOX}`,
    async (page) => {
      const faults: string[] = [];
      for (const step of steps) faults.push(...(await take(page, step)));
      return faults;
    },
    true,
  );
const COMES = () => {
  const box = document.getElementById('box') as HTMLElement & { comes?: Animation };
  box.comes = box.animate({ opacity: [0, 1] }, { duration: 200, fill: 'both' });
};
type Coming = HTMLElement & { comes: Animation };
const motionOf = (id: string) => {
  const found = motions.find((motion) => motion.id === id);
  if (!found) throw new Error(`motion.json has no "${id}"`);
  return found;
};
export const CLOCK_HELD: Case[] = [
  {
    what: 'an animation in CSS that waits 60 ms first',
    should: 'pass',
    run: held(
      [
        { at: 40, do: () => document.getElementById('box')?.classList.add('late') },
        { at: 90, opacity: 0 },
        { at: 200, opacity: 0.5 },
      ],
      '.late { animation: come 200ms linear 60ms both }',
    ),
  },
  {
    what: 'an animation in CSS that goes on for ever, in its third round',
    should: 'pass',
    run: held(
      [
        { at: 40, do: () => document.getElementById('box')?.classList.add('round') },
        { at: 540, opacity: 0.5 },
      ],
      '.round { animation: come 200ms linear infinite }',
    ),
  },
  {
    what: 'ten timers, each started by the one before',
    should: 'pass',
    run: held([
      {
        at: 40,
        do: () => {
          const box = document.getElementById('box') as HTMLElement;
          const step = (left: number): void => {
            box.style.opacity = String(1 - left / 10);
            if (left) setTimeout(() => step(left - 1), 20);
          };
          step(10);
        },
      },
      { at: 140, opacity: 0.5 },
      { at: 240, opacity: 1 },
    ]),
  },
  {
    what: 'a transition in CSS that starts when a style changes',
    should: 'pass',
    run: held(
      [
        { at: 40, do: () => ((document.getElementById('box') as HTMLElement).style.opacity = '1') },
        { at: 140, opacity: 0.5 },
        { at: 240, opacity: 1 },
      ],
      '#box { transition: opacity 200ms linear }',
    ),
  },
  {
    what: 'an animation in CSS that runs backwards',
    should: 'pass',
    run: held(
      [
        { at: 40, do: () => document.getElementById('box')?.classList.add('backwards') },
        { at: 140, opacity: 0.5 },
        { at: 240, opacity: 0 },
      ],
      '.backwards { animation: come 200ms linear reverse both }',
    ),
  },
  {
    what: 'an animation in CSS that begins 100 ms in',
    should: 'pass',
    run: held(
      [
        { at: 40, do: () => document.getElementById('box')?.classList.add('early') },
        { at: 90, opacity: 0.75 },
        { at: 140, opacity: 1 },
      ],
      '.early { animation: come 200ms linear -100ms both }',
    ),
  },
];

export const CLOCK_MISSED: Case[] = [
  {
    what: 'an animation that is turned round goes back the way it came',
    should: 'pass',
    run: held([
      { at: 40, do: COMES },
      { at: 340, opacity: 1, do: () => (document.getElementById('box') as Coming).comes.reverse() },
      { at: 440, opacity: 0.5 },
      { at: 540, opacity: 0 },
    ]),
  },
  {
    what: 'an animation that is played a second time moves a second time',
    should: 'pass',
    run: held([
      { at: 40, do: COMES },
      { at: 340, opacity: 1, do: () => (document.getElementById('box') as Coming).comes.play() },
      { at: 440, opacity: 0.5 },
    ]),
  },
  {
    what: 'an animation that the page pauses stands still',
    should: 'pass',
    run: held([
      { at: 40, do: COMES },
      { at: 140, opacity: 0.5, do: () => (document.getElementById('box') as Coming).comes.pause() },
      { at: 240, opacity: 0.5 },
    ]),
  },
  {
    what: 'an animation that the page holds still stands still',
    should: 'pass',
    run: held(
      [
        { at: 40, do: () => document.getElementById('box')?.classList.add('held') },
        { at: 140, opacity: 0 },
      ],
      '.held { animation: come 200ms linear paused both }',
    ),
  },
  {
    what: 'a new page that stands in something nobody can see',
    should: 'be found',
    run: small(
      '<div data-scene="x" style="width: 800px; height: 600px"><p data-move="old-page" style="opacity: 0">.</p><p data-move="new-bar">.</p><div style="opacity: 0"><p data-move="new-page">.</p></div></div>',
      async (page) =>
        momentFaults(motionOf('page-change'), 240, 'dark', await page.evaluate(() => window.measure.moving())),
    ),
  },
  {
    what: 'the left bar hears that the pointer leaves it',
    should: 'pass',
    run: small(
      `<div data-scene="x" style="width: 1440px; height: 900px"><div data-move="bar" style="width: 232px; height: 900px" onpointerenter="this.dataset.saw = 'came'" onpointerleave="this.dataset.saw = 'left'">.</div></div>`,
      async (page) => {
        const steps = [
          { at: -100, hover: 'bar' },
          { at: 0, leave: 'bar' },
        ];
        await playAndLook(page, motionOf('bar-folds'), 'dark', steps);
        const saw = await page.locator('[data-move="bar"]').getAttribute('data-saw');
        return saw === 'left' ? [] : [`the last thing the bar saw is that the pointer ${saw}`];
      },
      true,
    ),
  },
];
