// MOVE-offline-W01 is measured in tests/visual/moves.spec.ts, on what apps/web holds out in its drawn.tsx as `moves: { offline }`.
// This is the rest of it, in the app itself: when it comes. design/motion.json: no connection for 2 seconds, and shorter than that
// nothing is shown. Back again, "Back. All of it is sent" stays for 2 seconds.
import type { Page } from '@playwright/test';
import { atRest, expect, shows, test } from './app.ts';
import { given } from './worlds.ts';

const NOTE = '[data-move="note"]';
const note = (page: Page) => page.locator(NOTE).first();
const setLine = (page: Page, line: 'online' | 'offline'): Promise<void> =>
  page.evaluate((to) => {
    if (!window.fakes?.client) throw new Error('not built: W01. The app put no client in window.fakes');
    window.fakes.client.setLine(to);
  }, line);
const heightOf = (page: Page): Promise<number> =>
  page.evaluate(() => document.querySelector('[data-move="note"]')?.getBoundingClientRect().height ?? 0);

test('MOVE-offline-W01: after 2 seconds without a line, and 2 more when it is back', async ({ app }) => {
  const picks = given();
  const page = await app.open({
    given: picks,
    before: (fresh) => fresh.clock.install({ time: picks.world.workspace.at }),
  });
  await atRest(page);

  await setLine(page, 'offline');
  await page.clock.runFor(1900);
  await setLine(page, 'online');
  await page.clock.runFor(4000);
  expect(await heightOf(page), 'nothing for a line that was gone for less than 2 seconds').toBe(0);

  await setLine(page, 'offline');
  await page.clock.runFor(1900);
  expect(await heightOf(page), 'nothing before 2 seconds').toBe(0);
  await page.clock.runFor(600);
  await expect.poll(() => shows(page, NOTE)).toBe(true);

  await setLine(page, 'online');
  await page.clock.runFor(1000);
  await expect(note(page)).toContainText('Back. All of it is sent');
  await page.clock.runFor(700);
  expect(await shows(page, NOTE)).toBe(true);
  await page.clock.runFor(1500);
  await expect.poll(() => shows(page, NOTE)).toBe(false);
});
