// What the F07 checks share: the parts and states of the web kit, and how to put one on the stage.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { THEMES, type Theme } from '../../visual/lib/drawings.ts';
import { openStage } from '../../visual/lib/pages.ts';

export { THEMES, type Theme };
export const HERE = join(import.meta.dirname, '../../..');
const PARTS = join(HERE, 'design/parts/web/dark');

export type KitPart = { part: string; states: string[] };
/** Every web part drawn in design/parts/, with every state named in its drawing. */
export const partsWithStates = (): KitPart[] =>
  readdirSync(PARTS)
    .filter((file) => file.endsWith('.html'))
    .sort()
    .map((file) => {
      const html = readFileSync(join(PARTS, file), 'utf8');
      const states = [...html.matchAll(/data-state="([^"]+)"/g)].map((found) => found[1] ?? '').filter(Boolean);
      return { part: file.replace(/\.html$/, ''), states: [...new Set(states)] };
    });

/** The stage holds the state out, or says "not built". Hover, pressed and focus are reached from the rest state. */
export const mountPart = async (page: Page, part: string, state: string): Promise<void> => {
  const mounted = await page.evaluate(([name, which]) => window.stage.part(name, which), [part, state] as const);
  if (mounted) {
    await page.evaluate(() => document.fonts.ready);
    return;
  }
  const base = state.replace(/\.(hover|pressed|focus)$/, '');
  if (base !== state) {
    const fallback = await page.evaluate(([name, which]) => window.stage.part(name, which), [part, base] as const);
    if (fallback) {
      await page.evaluate(() => document.fonts.ready);
      return;
    }
  }
  throw new Error(`not built: F07. The stage has no drawn part ${part} in state ${state}`);
};

/** A real pointer and a real keyboard take the part to the state its drawing names. */
export const actState = async (page: Page, state: string): Promise<void> => {
  const target = page.locator('#room > *').first();
  const what = /(?:^|\.)(hover|pressed|focus)$/.exec(state)?.[1];
  await page.mouse.move(0, 0);
  if (what === 'hover') await target.hover({ force: true });
  if (what === 'pressed') {
    await target.hover({ force: true });
    await page.mouse.down();
  }
  if (what === 'focus') {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    for (let i = 0; i < 30; i += 1) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => Boolean(document.activeElement?.closest('#room')))) break;
    }
  }
};

/** Puts one state in the room. A planted case has a way of its own. */
export type Show = (page: Page, state: string) => Promise<void>;
export const showPart =
  (part: string): Show =>
  async (page, state) => {
    await mountPart(page, part, state);
    await actState(page, state);
  };

export const release = async (page: Page): Promise<void> => {
  await page.mouse.up().catch(() => undefined);
};

/** A page with the stage open in one theme, with motion stopped so a picture is the same every time. */
export const openPartPage = async (
  browser: Browser,
  theme: Theme,
  reducedMotion: 'reduce' | 'no-preference' = 'reduce',
): Promise<{ context: BrowserContext; page: Page }> => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion });
  const page = await context.newPage();
  await openStage(page, theme);
  return { context, page };
};
