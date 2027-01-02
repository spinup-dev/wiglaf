// What MOV-7 looks at in a movement: how long its frames take, and what changes from one frame to the next.
import type { Page } from '@playwright/test';
import type { Beat } from './watcher.ts';

/** A frame is 16.7 ms: one beat of a screen with 60 in a second. One that isn't ready in time waits for the next beat, so a frame takes
 *  1 beat, or 2, or 3, and never something between. Counting them leaves out the tenths by which a busy clock is off. */
const BEAT_MS = 1000 / 60;
export const beatsOf = ({ took }: Beat): number => Math.max(1, Math.round(took / BEAT_MS));
/** 50 ms are 3 beats. */
const MOST_BEATS = 3;
/** 95 of 100. */
const IN_TIME = 0.95;

export type Smooth = { share: number; worst: number; frames: number };
export const smoothness = (beats: Beat[]): Smooth => {
  const all = beats.map(beatsOf);
  return {
    frames: all.length,
    share: all.filter((beat) => beat === 1).length / all.length,
    worst: Math.max(...all),
  };
};
const middle = (values: number[]): number => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? Number.NaN;
/** Each number of its own, over all rounds. */
export const middleOf = (rounds: Smooth[]): Smooth => ({
  frames: middle(rounds.map((round) => round.frames)),
  share: middle(rounds.map((round) => round.share)),
  worst: middle(rounds.map((round) => round.worst)),
});
export const isSmooth = ({ share, worst }: Smooth): boolean => share >= IN_TIME && worst <= MOST_BEATS;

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
