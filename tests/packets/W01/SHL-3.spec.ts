// SHL-3: the folded left bar holds the same things at the same height as the open one. Open and close it: no sign moves more than 1 px
// up or down. Each frame is measured, on the way too. The circle with the person's letter isn't a sign: the mockups themselves
// draw it 28 px apart, in Main at 819 and in LiveCall at 847.
import type { Page } from '@playwright/test';
import { type App, expect, shows, test } from './app.ts';
import type { Place } from './watcher.ts';
import { given } from './worlds.ts';

const MOST = 1;
const OPEN = '[data-part="sidebar"]';
const FOLDED = '[data-part="rail"]';

const waysOf = (places: Place[], bar: string): string[] => {
  const all = places.filter((place) => place.bar === bar);
  const last = all.at(-1)?.at;
  return all.filter((place) => place.at === last).map((place) => place.to);
};
/** The links in both bars that have no height of their own in more than one frame, by where they lead and which of them it is. */
const faultsOf = (places: Place[]): string[] => {
  const heights = new Map<string, number[]>();
  const counts = new Map<string, number>();
  for (const { at, bar, to, y } of places) {
    const which = `${at} ${bar} ${to}`;
    const n = counts.get(which) ?? 0;
    counts.set(which, n + 1);
    heights.set(`${to} (${n + 1})`, [...(heights.get(`${to} (${n + 1})`) ?? []), y]);
  }
  return [...heights].flatMap(([sign, ys]) => {
    const moved = Math.max(...ys) - Math.min(...ys);
    return moved > MOST ? [`the sign of ${sign} moves ${moved.toFixed(1)} px up or down`] : [];
  });
};
const widthOf = (page: Page, bar: string): Promise<number> =>
  page
    .locator(bar)
    .first()
    .evaluate((el) => Math.round(el.getBoundingClientRect().width));
const expectFolded = async (page: Page): Promise<void> => {
  await expect.poll(() => shows(page, FOLDED), 'the folded bar shows').toBe(true);
  await expect.poll(() => shows(page, OPEN), 'the open bar shows').toBe(false);
};
const expectOpen = async (page: Page): Promise<void> => {
  await expect.poll(() => shows(page, OPEN), 'the open bar shows').toBe(true);
  await expect.poll(() => shows(page, FOLDED), 'the folded bar shows').toBe(false);
};

/** Opens and closes the bar, and gives every sign at every frame between. */
const openAndClose = async (page: Page, open: () => Promise<void>, close: () => Promise<void>): Promise<Place[]> => {
  await expectFolded(page);
  await page.evaluate(() => window.see.followSigns());
  await open();
  await expectOpen(page);
  // The movement takes 260 ms, and the last frames count too.
  await page.waitForTimeout(400);
  expect(await widthOf(page, OPEN)).toBe(232);
  await close();
  await expectFolded(page);
  await page.waitForTimeout(400);
  expect(await widthOf(page, FOLDED)).toBe(64);
  return page.evaluate(() => window.see.places());
};
const live = (app: App): Promise<Page> => app.open({ given: given({ live: true }) });

const expectSame = (places: Place[]): void => {
  const open = waysOf(places, 'sidebar');
  expect(open.length, 'places, channels and helpers at work').toBeGreaterThanOrEqual(4);
  expect(waysOf(places, 'rail'), 'the same things, in the same order').toEqual(open);
  expect(faultsOf(places)).toEqual([]);
};

test('SHL-3: under the pointer', async ({ app }) => {
  const page = await live(app);
  await page.mouse.move(900, 450);
  const places = await openAndClose(
    page,
    () => page.mouse.move(30, 200),
    () => page.mouse.move(900, 450),
  );
  expectSame(places);
});

test('SHL-3: with the keyboard', async ({ app }) => {
  const page = await live(app);
  const isInBar = (): Promise<boolean> =>
    page.evaluate(() => Boolean(document.activeElement?.closest('[data-part="sidebar"], [data-part="rail"]')));
  const tab = async (until: boolean, key: string): Promise<void> => {
    for (let i = 0; i < 60 && (await isInBar()) !== until; i += 1) await page.keyboard.press(key);
    expect(await isInBar(), `${key} ${until ? 'comes to' : 'leaves'} the left bar`).toBe(until);
  };
  const places = await openAndClose(
    page,
    () => tab(true, 'Tab'),
    () => tab(false, 'Tab'),
  );
  expectSame(places);
});
