// What a page does to the time of its own animations counts on the held clock, and on no other.
import { expect, type Page, test } from '@playwright/test';
import { addHold } from '../lib/pages.ts';

/** A machine with much to do takes its time between two steps. None of it may count. */
const WAIT = 120;
const PAGE =
  '<!doctype html><div id="box" style="opacity: 0; width: 40px; height: 40px; background: #888">.</div><script>const box = document.getElementById("box"); let ended = 0; const make = () => { const one = box.animate({ opacity: [0, 1] }, { duration: 200, fill: "both" }); one.onfinish = () => { ended += 1; }; return one; }; let one;</script>';

/** At a moment of the held clock: what `reads` should give then, and what the page does next. */
type Step = { at: number; is?: number | null; reads?: string; next?: string };
const play = async (page: Page, steps: Step[]): Promise<void> => {
  await addHold(page);
  await page.route('http://sample.test/', (route) => route.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.goto('http://sample.test/');
  for (const { at, is, reads = 'Number(getComputedStyle(box).opacity)', next } of steps) {
    await page.waitForTimeout(WAIT);
    await page.evaluate((ms) => window.hold.to(ms), at);
    const now = is === undefined ? undefined : await page.evaluate<number | null>(reads);
    if (typeof is === 'number') expect(now, `${reads} at ${at} ms`).toBeCloseTo(is, 1);
    else expect(now, `${reads} at ${at} ms`).toBe(is);
    if (next) await page.evaluate(`{ ${next} }`);
  }
};

const MOTION = 'one = make(); one.startTime = performance.now()';
/** By now the page has been open for much longer than the held clock says. */
const LATE: Step[] = [{ at: 0 }, { at: 30 }, { at: 60 }];
const CASES: Record<string, Step[]> = {
  'started the way Motion does it, half way at half time': [
    ...LATE,
    { at: 100, next: MOTION },
    { at: 200, is: 0.5 },
    { at: 300, is: 1 },
  ],
  'ends once, and not before its time': [
    ...LATE,
    { at: 100, next: MOTION },
    { at: 290, is: 0, reads: 'ended' },
    { at: 400, is: 1, reads: 'ended' },
  ],
  'started 50 ms ago': [
    { at: 100, next: 'make().startTime = performance.now() - 50' },
    { at: 150, is: 0.5 },
  ],
  'that starts in 60 ms waits for it': [
    { at: 100, next: 'make().startTime = performance.now() + 60' },
    { at: 150, is: 0 },
    { at: 260, is: 0.5 },
  ],
  'started by the time of the document': [
    { at: 100, next: 'make().startTime = document.timeline.currentTime' },
    { at: 200, is: 0.5 },
  ],
  'says when it started': [
    { at: 100, next: MOTION },
    { at: 180, is: 100, reads: 'one.startTime' },
    { at: 400, is: 100, reads: 'one.startTime' },
  ],
  'started by the page, then paused and played on': [
    { at: 100, next: MOTION },
    { at: 150, is: 0.25, next: 'one.pause()' },
    { at: 250, is: 0.25 },
    { at: 250, is: null, reads: 'one.startTime', next: 'one.play()' },
    { at: 300, is: 0.5 },
  ],
  'started by the page, then turned round': [
    { at: 100, next: MOTION },
    { at: 200, is: 0.5, next: 'one.reverse()' },
    { at: 250, is: 0.25 },
  ],
  'paused, then given a start, goes on': [
    { at: 100, next: 'one = make(); one.pause()' },
    { at: 150, is: 0, next: 'one.startTime = performance.now() - 100' },
    { at: 200, is: 0.75 },
  ],
  'moved to another moment goes on from there': [
    { at: 100, next: MOTION },
    { at: 150, is: 0.25, next: 'one.currentTime = 120' },
    { at: 200, is: 0.85 },
  ],
  'held still at another moment by taking its start away': [
    { at: 100, next: MOTION },
    { at: 150, is: 0.25, next: 'one.startTime = null; one.currentTime = 120' },
    { at: 250, is: 0.6 },
  ],
  'finished by the page stays at its end': [
    { at: 100, next: MOTION },
    { at: 150, is: 0.25, next: 'one.finish()' },
    { at: 170, is: 1 },
  ],
  'cancelled and played again begins anew': [
    { at: 100, next: MOTION },
    { at: 150, is: 0.25, next: 'one.cancel(); one.play()' },
    { at: 200, is: 0.25 },
  ],
};
for (const [what, steps] of Object.entries(CASES))
  test(`an animation ${what}`, async ({ page }) => {
    await play(page, steps);
  });
