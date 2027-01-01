// A small page of our own in a real browser, for cases.ts and clock.ts.
import type { Browser, Page } from '@playwright/test';
import { addHold, addMeasure } from '../../../visual/lib/pages.ts';

/** Something that was tried: the faults that the check names, and if there should be any. */
export type Case = { what: string; should: 'be found' | 'pass'; run: (browser: Browser) => Promise<string[]> };

const ADDRESS = 'http://sample.test/';
const LETTERS = 'margin: 0; font: 14px/20px "Geist Mono", "DejaVu Sans Mono", "Liberation Mono", monospace';
/** A page of our own. Nothing leaves the browser. */
export const open = async (page: Page, body: string): Promise<void> => {
  await addMeasure(page);
  await page.route(ADDRESS, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="en"><body style='${LETTERS}'>${body}</body></html>`,
    }),
  );
  await page.goto(ADDRESS);
  await page.evaluate(() => document.fonts.ready);
};
export const small =
  (body: string, run: (page: Page) => Promise<string[]>, isHeld = false) =>
  async (browser: Browser): Promise<string[]> => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      if (isHeld) await addHold(page);
      await open(page, body);
      return await run(page);
    } finally {
      await page.close();
    }
  };
