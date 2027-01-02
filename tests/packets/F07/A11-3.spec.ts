// A11-3: color never carries meaning alone. In grey, each state still has its word, sign or shape.
// Each drawn state of each web part is made grey. Two states of one part that differ in color may not become the same
// picture. Two that are the same picture in color too are no fault of this rule: color tells nobody anything there.
// Face is drawn so, here and resting: both may say "Resting" (SPEC.md 10.3), and only one of them moves ("faces" in
// design/motion.json). Row is too, pressed and chosen: a press looks at once like what it leads to.
import { type Browser, expect, type Page, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { openPartPage, partsWithStates, release, type Show, showPart, THEMES, type Theme } from './kit.ts';

type Picture = { width: number; height: number; colors: Buffer; lum: number[] };

const pictureOf = (png: Buffer): Picture => {
  const image = PNG.sync.read(png);
  const lum: number[] = [];
  for (let at = 0; at < image.data.length; at += 4) {
    const alpha = (image.data[at + 3] ?? 255) / 255;
    const red = image.data[at] ?? 0;
    const green = image.data[at + 1] ?? 0;
    const blue = image.data[at + 2] ?? 0;
    lum.push(Math.round((0.2126 * red + 0.7152 * green + 0.0722 * blue) * alpha + 255 * (1 - alpha)));
  }
  return { width: image.width, height: image.height, colors: image.data, lum };
};

const sameInGrey = (one: Picture, two: Picture): boolean => {
  if (one.width !== two.width || one.height !== two.height) return false;
  return one.lum.every((value, at) => Math.abs(value - (two.lum[at] ?? 0)) <= 3);
};

/** One step in one channel of one pixel is a difference, so only the very same picture is let off. */
const sameInColor = (one: Picture, two: Picture): boolean =>
  one.width === two.width && one.height === two.height && one.colors.equals(two.colors);

/**
 * The room's first thing. One that only holds others together (display: contents) has no box of its own, so then it's
 * the piece of the page with every box in it. A box of one pixel, such as a guard of the focus, is nothing to look at.
 */
const shoot = async (page: Page): Promise<Buffer | undefined> => {
  const first = page.locator('#room > *').first();
  const still = { animations: 'disabled', caret: 'hide' } as const;
  const clip = await first.evaluate((top) => {
    const holds = (el: Element): boolean => getComputedStyle(el).display === 'contents';
    const within = (el: Element): Element[] => (holds(el) ? [...el.children].flatMap(within) : [el]);
    if (!holds(top)) return 'its own';
    const boxes = within(top)
      .filter((el) => el.checkVisibility({ visibilityProperty: true }))
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.width > 1 && box.height > 1);
    if (!boxes.length) return 'none';
    const x = Math.floor(Math.min(...boxes.map((box) => box.left)) + scrollX);
    const y = Math.floor(Math.min(...boxes.map((box) => box.top)) + scrollY);
    const right = Math.ceil(Math.max(...boxes.map((box) => box.right)) + scrollX);
    const bottom = Math.ceil(Math.max(...boxes.map((box) => box.bottom)) + scrollY);
    return { x, y, width: right - x, height: bottom - y };
  });
  if (clip === 'none') return undefined;
  return clip === 'its own' ? first.screenshot(still) : page.screenshot({ ...still, clip, fullPage: true });
};

/** What is in the room now: its picture, or that nothing of it is left in grey. */
const lookAt = async (page: Page, where: string): Promise<Picture | string> => {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
  const seen = await page.evaluate(() => {
    const room = document.getElementById('room');
    return { words: (room?.textContent ?? '').trim(), icons: room?.querySelectorAll('[data-icon]').length ?? 0 };
  });
  const png = await shoot(page);
  if (!png) return `${where}: nothing has a box, so nobody sees it`;
  const picture = pictureOf(png);
  const ground = picture.lum[0] ?? 255;
  const shape = picture.lum.filter((value) => Math.abs(value - ground) > 4).length;
  return !seen.words && seen.icons === 0 && shape < 8 ? `${where}: nothing in grey, no word, sign or shape` : picture;
};

const colorAloneFaults = (where: string, shots: Map<string, Picture>): string[] => {
  const all = [...shots];
  return all.flatMap(([first, one], i) =>
    all
      .slice(i + 1)
      .flatMap(([second, two]) =>
        sameInGrey(one, two) && !sameInColor(one, two)
          ? [`${where}: ${first} and ${second} look the same in grey; color is carrying the difference`]
          : [],
      ),
  );
};

/** Every state in turn, put in the room by show. */
const faultsOf = async (page: Page, where: string, states: string[], show: Show): Promise<string[]> => {
  const shots = new Map<string, Picture>();
  const faults: string[] = [];
  for (const state of states) {
    await show(page, state);
    const result = await lookAt(page, `${where}.${state}`);
    await release(page);
    if (typeof result === 'string') faults.push(result);
    else shots.set(state, result);
  }
  return [...faults, ...colorAloneFaults(where, shots)];
};

const themeFaults = async (browser: Browser, part: string, states: string[], theme: Theme): Promise<string[]> => {
  const { context, page } = await openPartPage(browser, theme);
  try {
    return await faultsOf(page, `${theme} ${part}`, states, showPart(part));
  } finally {
    await context.close();
  }
};

for (const { part, states } of partsWithStates())
  test(part, async ({ browser }) => {
    const faults = (await Promise.all(THEMES.map((theme) => themeFaults(browser, part, states, theme)))).flat();
    expect(faults).toEqual([]);
  });

// Planted pairs, which need no part: they show that the check above finds what it should, and lets the rest through.
const GREEN = 'rgb(30, 114, 30)';
/** In grey it's the same as GREEN. */
const RED = 'rgb(200, 60, 60)';
const DOT = '<circle cx="12" cy="12" r="8"/>';
const TICK = '<path d="M4 12l6 6L20 6l-2-2-8 9-4-4z"/>';
const CROSS = '<path d="M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z"/>';
const sign = (color: string, shape: string, ground = 'white'): string =>
  `<div style="width:24px;height:24px;background:${ground}"><svg viewBox="0 0 24 24" width="24" height="24" fill="${color}">${shape}</svg></div>`;
const word = (color: string, says: string): string =>
  `<div style="width:80px;height:24px;background:white;color:${color}">${says}</div>`;
/** Two things in a box that isn't there, after a guard of the focus, as a library draws a dialog. */
const held = (one: string, two: string): string =>
  `<div style="display:contents"><i style="position:fixed;top:0;width:1px;height:1px"></i><div style="display:contents">${one}${two}</div></div>`;
const ALONE = 'plant: one and two look the same in grey; color is carrying the difference';

const PLANTS: [what: string, one: string, two: string, faults: string[]][] = [
  ['one shape in green and in red', sign(GREEN, DOT), sign(RED, DOT), [ALONE]],
  ['one word in green and in red', word(GREEN, 'Ready'), word(RED, 'Ready'), [ALONE]],
  ['one shape in two colors a single step apart', sign(GREEN, DOT), sign('rgb(30, 114, 31)', DOT), [ALONE]],
  ['a tick and a cross in green and in red', sign(GREEN, TICK), sign(RED, CROSS), []],
  ['two words in green and in red', word(GREEN, 'Sent'), word(RED, 'Failed'), []],
  [
    'the second of two things in green and in red, held by what has no box',
    held(word(RED, 'Ready'), sign(GREEN, DOT)),
    held(word(RED, 'Ready'), sign(RED, DOT)),
    [ALONE],
  ],
  [
    'a tick and a cross held by what has no box',
    held(word(RED, 'Ready'), sign(GREEN, TICK)),
    held(word(RED, 'Ready'), sign(RED, CROSS)),
    [],
  ],
  [
    'a part in which nothing has a box',
    held('', ''),
    held('Ready', ''),
    ['plant.one: nothing has a box, so nobody sees it', 'plant.two: nothing has a box, so nobody sees it'],
  ],
  ['the same picture twice', sign(GREEN, DOT), sign(GREEN, DOT), []],
  [
    'a red shape that is gone in grey, and nothing at all',
    sign(RED, DOT, GREEN),
    sign(GREEN, ''),
    ['plant.one: nothing in grey, no word, sign or shape', 'plant.two: nothing in grey, no word, sign or shape'],
  ],
];

for (const [what, one, two, faults] of PLANTS)
  test(`${faults.length ? 'finds' : 'lets through'} ${what}`, async ({ page }) => {
    const plants: Record<string, string> = { one, two };
    const found = await faultsOf(page, 'plant', Object.keys(plants), (on, state) =>
      on.setContent(`<!doctype html><div id="room">${plants[state]}</div>`),
    );
    expect(found).toEqual(faults);
  });
