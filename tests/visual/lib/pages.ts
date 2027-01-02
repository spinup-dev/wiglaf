// Opening a drawing and our own page beside it, both standing still, and taking a picture of each.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { STAGE } from '../stage/port.ts';
import type { Look, Shot } from './compare.ts';
import { addressOf, ROOT, type Screen, type Theme } from './drawings.ts';
import type { Seen } from './movement.ts';

const PAGE = join(ROOT, 'tests/visual/page');
type Corner = {
  name: string;
  own: number[];
  isRound: boolean;
  outer: { own: number[]; isRound: boolean } | null;
};
/** What doesn't fit. The key says which box it is, and stays the same when its words change. */
type Long = { key: string; says: string };
type Measure = {
  look(root?: Element): Look;
  lookAt(el: Element): Look;
  moving(attribute?: string): Seen;
  corners(): Corner[];
  stretch(): void;
  /** How many buttons have this color. */
  painted(color: string): number;
  cutWords(): Long[];
  wordsOnWords(): Long[];
};
declare global {
  interface Window {
    measure: Measure;
    hold: { to(ms: number): Promise<void>; now(): number };
  }
}
/** The two files of page/ that read what is drawn. They run in the page itself, before it does. */
export const addMeasure = async (page: Page): Promise<void> => {
  for (const name of ['measure', 'rules']) await page.addInitScript({ path: join(PAGE, `${name}.js`) });
};
/**
 * hold.js moves every animation to its place, but only when the check asks for the next moment. Until then one that a press has just begun
 * would run on real time, and on a busy machine come to its end. So the browser's own clock for animations stands still from the first page on.
 */
export const addHold = async (page: Page): Promise<void> => {
  await page.addInitScript({ path: join(PAGE, 'hold.js') });
  const session = await page.context().newCDPSession(page);
  await session.send('Animation.enable');
  await session.send('Animation.setPlaybackRate', { playbackRate: 0 });
};

/** Everything that comes to an end has ended, and every letter is there. */
export const still = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const ends = (a: Animation) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime));
    for (const animation of document.getAnimations()) if (ends(animation)) animation.finish();
  });
};
const STILL = { animations: 'disabled', caret: 'hide', scale: 'css' } as const;

export const shootPage = async (page: Page): Promise<Shot> => {
  await still(page);
  return { ...(await page.evaluate(() => window.measure.look())), png: await page.screenshot(STILL) };
};
/** Room for the ring around what has the focus. */
const AROUND = 5;
export const shootPart = async (page: Page, part: Locator): Promise<Shot> => {
  await still(page);
  const box = await part.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return { x: left, y: top, width, height };
  });
  const clip = {
    x: Math.max(0, Math.floor(box.x) - AROUND),
    y: Math.max(0, Math.floor(box.y) - AROUND),
    width: Math.ceil(box.width) + AROUND * 2,
    height: Math.ceil(box.height) + AROUND * 2,
  };
  return {
    ...(await part.evaluate((el) => window.measure.lookAt(el))),
    png: await page.screenshot({ ...STILL, clip, fullPage: true }),
  };
};

export const openMockup = async (page: Page, kind: 'screens' | 'parts', theme: Theme, name: string): Promise<void> => {
  await addMeasure(page);
  await page.goto(addressOf(kind, theme, name));
};
/** One state of a drawn part, alone on the page and where ours will stand. */
export const aloneInMockup = async (page: Page, state: string): Promise<Locator> => {
  await page.evaluate((name) => {
    const body = document.body as HTMLElement & { drawn?: Map<string, Element> };
    body.drawn ??= new Map(
      [...document.querySelectorAll<HTMLElement>('[data-state]')].map((el) => [el.dataset.state ?? '', el]),
    );
    const room = Object.assign(document.createElement('div'), { id: 'room' });
    room.style.cssText = 'display:flex;align-items:flex-start;padding:60px';
    body.style.cssText = 'display:block;padding:0;margin:0';
    room.append(body.drawn.get(name) as Element);
    body.replaceChildren(room);
  }, state);
  return page.locator(`[data-state="${state}"]`);
};

/** Our own page. Nothing it asks for may come from anywhere but the stage. */
export const openStage = async (page: Page, theme: Theme): Promise<void> => {
  await addMeasure(page);
  await page.route(
    (url) => url.protocol.startsWith('http') && url.origin !== new URL(STAGE).origin,
    (route) => route.abort(),
  );
  await page.goto(STAGE);
  await page.evaluate((t) => window.stage.theme(t), theme);
};
/** The mockup without its page: the left bar stays, and an empty place is where ours goes. Search lies over a whole page, so there everything stays. */
export const frameOf = (page: Page, overlay = false): Promise<string> =>
  page.evaluate((keepPage) => {
    const whole = document.body.firstElementChild?.cloneNode(true) as HTMLElement;
    const bar = whole.querySelector('[data-part="sidebar"], [data-part="rail"]');
    if (!bar) return '';
    const place = Object.assign(document.createElement('div'), { id: 'page' });
    place.style.display = 'contents';
    const first = [...whole.children].find((child) => child.contains(bar));
    if (!keepPage && first) whole.replaceChildren(first);
    whole.append(place);
    return whole.outerHTML;
  }, overlay);

/** What a person looks at after a picture failed: the drawing, ours, and where they differ. */
export const keep = (id: string, pictures: Record<string, Buffer | undefined>): string => {
  const folder = join(ROOT, 'test-results/pictures');
  mkdirSync(folder, { recursive: true });
  for (const [name, png] of Object.entries(pictures)) if (png) writeFileSync(join(folder, `${id}.${name}.png`), png);
  return `test-results/pictures/${id}.*.png`;
};
export const settingsOf = (screen: Screen) => ({
  viewport: { width: screen.width, height: screen.height },
  time: new Date(screen.at),
});
