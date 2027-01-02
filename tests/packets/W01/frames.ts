// What MOV-7 looks at in a movement: how long its frames take, and what changes from one frame to the next.
import type { Page } from '@playwright/test';
import { type Noted, SLOWER, workBetween } from './trace.ts';

const IN_TIME_MS = 16.7;
const MOST_MS = 50;
/** 95 of 100. */
const IN_TIME = 0.95;

/** What the frames of one movement cost the slower computer, in ms: everything that the page's thread does from one frame to the next, which is
 *  the app's own code, styles, layout and painting. */
export type Costs = { first: number; moving: number[] };
/** The first frame is the press itself: what the app does with it, and the new page that is laid out, once. Then it moves. */
export const costsOf = (notes: Noted[]): Costs => {
  const begin = notes.find(({ name }) => name === 'w01:begin');
  const frames = notes.filter(({ name }) => name === 'w01:frame');
  const [, second] = frames;
  if (!begin || !second) throw new Error('The record of the browser has no two frames after the press');
  const moving = frames.slice(1, -1).map((frame, i) => workBetween(frame, frames[i + 2] ?? frame) * SLOWER);
  return { first: workBetween(begin, second) * SLOWER, moving };
};
export type Smooth = { frames: number; share: number; worst: number };
/** 95 of 100 are of the frames in which it moves. None over 50 is of all of them, so the press too. */
export const smoothness = (changes: Costs[]): Smooth => {
  const moving = changes.flatMap((change) => change.moving);
  return {
    frames: moving.length,
    share: moving.filter((ms) => ms <= IN_TIME_MS).length / moving.length,
    worst: Math.max(...moving, ...changes.map((change) => change.first)),
  };
};
const middle = (values: number[]): number => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? Number.NaN;
/** Each number of its own, over all rounds. */
export const middleOf = (rounds: Smooth[]): Smooth => ({
  frames: middle(rounds.map((round) => round.frames)),
  share: middle(rounds.map((round) => round.share)),
  worst: middle(rounds.map((round) => round.worst)),
});
export const isSmooth = ({ share, worst }: Smooth): boolean => share >= IN_TIME && worst <= MOST_MS;

type Look = { part: string; place: string; style: Record<string, string> };
type Kept = Map<Element, Look>;
declare global {
  interface Window {
    lastLook?: Kept;
  }
}
export type Change = { part: string; prop: string };
/** What is another way than at the last look, for everything that was there then too. `offsetLeft` and the like don't count a
 *  transform, so they change only when the page was laid out again. */
export const changesSinceLast = (page: Page): Promise<Change[]> =>
  page.evaluate(() => {
    const nameOf = (el: Element): string =>
      el.getAttribute('data-move') ??
      el.getAttribute('data-part') ??
      `${el.tagName.toLowerCase()} in ${el.closest('[data-move], [data-part]')?.getAttribute('data-move') ?? el.closest('[data-part]')?.getAttribute('data-part') ?? 'the page'}`;
    const look = (el: Element): Look => {
      const style = getComputedStyle(el);
      const box = el instanceof HTMLElement ? [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight] : [];
      return {
        part: nameOf(el),
        place: box.join(' '),
        style: Object.fromEntries([...style].map((name) => [name, style.getPropertyValue(name)])),
      };
    };
    const now: Kept = new Map();
    for (const el of document.body.querySelectorAll('*'))
      if (!el.closest('script, style') && el.checkVisibility()) now.set(el, look(el));
    const last = window.lastLook ?? new Map<Element, Look>();
    window.lastLook = now;
    return [...now].flatMap(([el, { part, place, style }]) => {
      const before = last.get(el);
      if (!before) return [];
      const changed = Object.keys(style).filter((name) => style[name] !== before.style[name]);
      return [...(place === before.place ? [] : ['its place on the page']), ...changed].map((prop) => ({ part, prop }));
    });
  });

/** What a frame may change: transform, opacity and colors. `corner` is a number of motion.json for a window that grows, and a round
 *  corner is only painted. The rest here isn't seen: how it will move, and whether it takes the pointer. */
const MAY = [
  /^(transform|translate|rotate|scale|opacity)$/,
  /color$|^(fill|stroke)$/,
  /radius$/,
  /^(transform-origin|perspective-origin|will-change|pointer-events|cursor|user-select|-webkit-user-select)$/,
  /^(animation|transition)(-|$)/,
];
export const mayChange = ({ prop }: Change): boolean => MAY.some((way) => way.test(prop));
