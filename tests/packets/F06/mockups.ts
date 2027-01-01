// What the browser tests of F06 share: two pages side by side, and the list of web mockups.
import type { Browser, Page } from '@playwright/test';
import { type Screen, screens, type Theme } from '../../visual/lib/drawings.ts';
import { openMockup, settingsOf } from '../../visual/lib/pages.ts';

export const webScreens = screens.filter((screen) => screen.on === 'web');
const screenOf = (id: string): Screen => {
  const found = screens.find((screen) => screen.id === id);
  if (!found) throw new Error(`screens.json has no "${id}"`);
  return found;
};

/** Two pages that know nothing of each other, as the mockup and ours are in the real check. */
export const withTwoPages = async <T>(
  browser: Browser,
  viewport: { width: number; height: number },
  run: (one: Page, two: Page) => Promise<T>,
): Promise<T> => {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', timezoneId: 'Asia/Kolkata' });
  try {
    return await run(await context.newPage(), await context.newPage());
  } finally {
    await context.close();
  }
};
/** One mockup by itself, at the size it was drawn for. */
export const withMockup = async <T>(
  browser: Browser,
  id: string,
  theme: Theme,
  run: (page: Page) => Promise<T>,
): Promise<T> => {
  const context = await browser.newContext({ viewport: settingsOf(screenOf(id)).viewport, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await openMockup(page, 'screens', theme, id);
    return await run(page);
  } finally {
    await context.close();
  }
};
export const sizeOf = (id: string): { width: number; height: number } => settingsOf(screenOf(id)).viewport;
