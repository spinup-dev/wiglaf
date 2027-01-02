// VIS-4: widths from 320 to 2560 px work. 7 widths, no sideways scroll, no cut text, nothing on top of something else.
// Both ends, the width of the mockups, a phone, and the narrowest of each layout of SPEC.md 14.2: under 760 px the page uses the
// phone's, and under 1,190 px the side panel goes under. In both languages, since the words are not as long.
import type { Page } from '@playwright/test';
import { addMeasure } from '../../visual/lib/pages.ts';
import { expect, type Given, TASK, TODAY, test } from './app.ts';
import { given } from './worlds.ts';

const WIDTHS = [320, 390, 760, 1000, 1190, 1440, 2560];
const NARROW = 760;
const SIDE_UNDER = 1190;
const heightOf = (width: number): number => (width < NARROW ? 844 : 900);

/** What sticks out of the window, or lies under something else, so nobody can read or press it. */
const placeFaults = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const CONTROLS = 'a[href], button, input, select, textarea, [role="button"], [role="tab"], [role="menuitem"]';
    const nameOf = (el: Element): string =>
      el.getAttribute('aria-label') ?? (el.textContent?.trim().slice(0, 30) || el.tagName.toLowerCase());
    const isSeen = (el: Element): boolean => {
      const { width, height } = el.getBoundingClientRect();
      return width > 1.5 && height > 1.5 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    const hasWords = (el: Element): boolean =>
      [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    /** A row that is made to be pushed sideways may go on past the edge. */
    const scrollsSideways = (el: Element): boolean => {
      for (let at = el.parentElement; at && at !== document.body; at = at.parentElement)
        if (/auto|scroll/.test(getComputedStyle(at).overflowX) && at.scrollWidth > at.clientWidth) return true;
      return false;
    };
    const things = [...document.body.querySelectorAll('*')].filter(
      (el) => (el.matches(CONTROLS) || (el instanceof HTMLElement && hasWords(el))) && isSeen(el),
    );
    const outside = things
      .filter((el) => {
        const { left, right } = el.getBoundingClientRect();
        return (left < -1 || right > document.documentElement.clientWidth + 1) && !scrollsSideways(el);
      })
      .map((el) => `"${nameOf(el)}" goes past the side of the window`);
    const isUnder = (el: Element): boolean => {
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const { left, top, width, height } = el.getBoundingClientRect();
      const on = document.elementFromPoint(left + width / 2, top + height / 2);
      return !on || !(el.contains(on) || on.contains(el));
    };
    const covered = things.filter(isUnder).map((el) => `something lies on "${nameOf(el)}"`);
    window.scrollTo({ left: 5000, top: 0, behavior: 'instant' });
    const sideways = window.scrollX > 0 ? [`the page scrolls ${window.scrollX} px sideways`] : [];
    window.scrollTo({ left: 0, top: 0, behavior: 'instant' });
    return [...new Set([...sideways, ...outside, ...covered])];
  });
const faultsAt = async (page: Page, where: string): Promise<string[]> => {
  const words = await page.evaluate(() => [...window.measure.cutWords(), ...window.measure.wordsOnWords()]);
  const places = await placeFaults(page);
  return [...words.map((word) => word.says), ...places].map((fault) => `${where}: ${fault}`);
};

/** SPEC.md 14.2: on a phone Today, Tasks and Library are at the bottom, and there is no left bar. */
const layoutFaults = (page: Page, width: number): Promise<string[]> =>
  page.evaluate(
    ([at, narrow]) => {
      const isSeen = (el: Element): boolean => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      const bars = [...document.querySelectorAll('[data-part="sidebar"], [data-part="rail"]')].filter(isSeen);
      if (at >= narrow) return bars.length === 1 ? [] : [`${at} px: ${bars.length} left bars show`];
      const tabs = [...document.querySelectorAll('nav a[href="/"]')].filter(isSeen);
      const isLow = tabs.some((tab) => tab.getBoundingClientRect().bottom > window.innerHeight - 100);
      return [
        ...(bars.length ? [`${at} px: the left bar shows on a phone`] : []),
        ...(isLow ? [] : [`${at} px: Today isn't among the tabs at the bottom`]),
      ];
    },
    [width, NARROW] as const,
  );
const sideFaults = async (page: Page, width: number): Promise<string[]> => {
  const isBeside = await page.evaluate(() => {
    const side = document.querySelector('[data-move="side"]')?.getBoundingClientRect();
    const title = document.querySelector('main h1')?.getBoundingClientRect();
    return side && title ? side.left >= title.right - 1 && side.top < title.bottom + 100 : undefined;
  });
  if (isBeside === undefined) return [`${width} px: there is no side panel`];
  if (width >= SIDE_UNDER) return isBeside ? [] : [`${width} px: the side panel isn't beside the page`];
  return isBeside ? [`${width} px: the side panel should go under`] : [];
};

type Where = { name: string; path: string; picks: Given; withSide?: boolean };
const PLACES: Where[] = [
  { name: 'Today', path: TODAY, picks: given() },
  { name: 'Today, in Hindi', path: TODAY, picks: given({ language: 'hi' }) },
  { name: 'a live screen', path: TODAY, picks: given({ live: true }) },
  { name: 'the task', path: TASK, picks: given() },
  { name: 'the task with its side panel', path: TASK, picks: given(), withSide: true },
  { name: 'the task with its side panel, in Hindi', path: TASK, picks: given({ language: 'hi' }), withSide: true },
];
for (const { name, path, picks, withSide } of PLACES)
  test(`VIS-4: ${name}`, async ({ app }) => {
    const faults: string[] = [];
    for (const width of WIDTHS) {
      const page = await app.open({
        path,
        given: picks,
        context: { viewport: { width, height: heightOf(width) }, reducedMotion: 'reduce' },
        before: addMeasure,
      });
      if (withSide) await page.locator('main [data-part="row"]').first().click();
      const where = `${width} px`;
      faults.push(...(await faultsAt(page, where)), ...(await layoutFaults(page, width)));
      if (withSide) faults.push(...(await sideFaults(page, width)));
    }
    expect(faults).toEqual([]);
  });

test('VIS-4: a window that is pulled from wide to narrow', async ({ app }) => {
  const page = await app.open({ path: TASK, context: { reducedMotion: 'reduce' }, before: addMeasure });
  await page.locator('main [data-part="row"]').first().click();
  const faults: string[] = [];
  for (const width of [...WIDTHS].reverse()) {
    await page.setViewportSize({ width, height: heightOf(width) });
    // The app hears of it with the next frame, and has changed by the one after.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    faults.push(...(await faultsAt(page, `${width} px`)), ...(await layoutFaults(page, width)));
  }
  expect(faults).toEqual([]);
});
