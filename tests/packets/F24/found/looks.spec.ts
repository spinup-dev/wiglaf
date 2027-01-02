// Each drawn state of each phone part beside its drawing in design/parts/phone, in both themes, as PART-<name>-phone will
// do once F18 has its emulator: the same reading (tests/visual/page) and the same limit of 2 px (SPEC.md 16.3). Letters
// are measured, not their pixels, because a browser draws them and not a phone.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { lookFaults, PART, type Shot } from '../../../visual/lib/compare.ts';
import { addMeasure, aloneInMockup, shootPart } from '../../../visual/lib/pages.ts';
import { close, open, ROOT, show, type Theme } from './open.ts';

test.afterAll(close);

const THEMES = ['dark', 'light'] as const;
const WIDE = new Set(['Field', 'Picker']);
/** The focus is in presses.spec.ts. A photo is another one in our drawn.tsx. */
const ELSEWHERE = /(^|\.)(focus|shown)$/;
/** Names that only ours carries, for its movements. The sign in AppIcon holds the place of a picture. */
const OURS_ONLY = /boxes are marked|background image differs|the icon link is extra/;

type Two = { drawn: Page; ours: Page };
const openBoth = async (context: BrowserContext, theme: Theme, name: string): Promise<Two> => {
  const [drawn, ours] = [await context.newPage(), await context.newPage()];
  await addMeasure(drawn);
  await addMeasure(ours);
  await drawn.goto(pathToFileURL(join(ROOT, 'design/parts/phone', theme, `${name}.html`)).href);
  const room = WIDE.has(name) ? ({ room: 'column', width: 406 } as const) : { width: 1000 };
  await open(ours, { theme, still: true, ...room });
  return { drawn, ours };
};
/** The box that is painted: a Button paints the one inside what is pressed, a Person in color the circle. */
const ourBox = async (ours: Page, mockup: Locator, state: string): Promise<Locator> => {
  const inside = ours.locator('[data-part="button-box"]');
  if (await inside.count()) return inside.first();
  if (/^color\d/.test(state)) return ours.locator('[data-part="person"] > *').first();
  const name = await mockup.getAttribute('data-part');
  return name ? ours.locator(`[data-part="${name}"]`).first() : ours.locator('#room > * > *').first();
};
const shots = async ({ drawn, ours }: Two, name: string, state: string): Promise<[Shot, Shot] | undefined> => {
  if (!(await ours.evaluate(([n, s]) => window.phone.drawn(n, s), [name, state] as const))) return undefined;
  const mockup = await aloneInMockup(drawn, state);
  const box = await ourBox(ours, mockup, state);
  const press = /^\w*\.?pressed$/.test(state);
  const target = name === 'Segments' ? ours.getByText('Next') : box;
  if (press) {
    await target.hover({ force: true });
    await ours.mouse.down();
  }
  const pair: [Shot, Shot] = [await shootPart(drawn, mockup), await shootPart(ours, box)];
  await ours.mouse.up();
  await ours.mouse.move(0, 0);
  return pair;
};
const statesOf = (drawn: Page): Promise<string[]> =>
  drawn.locator('[data-state]').evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset.state ?? ''));

const faultsIn = async (context: BrowserContext, theme: Theme, name: string): Promise<string[]> => {
  const two = await openBoth(context, theme, name);
  const faults: string[] = [];
  for (const state of (await statesOf(two.drawn)).filter((s) => !ELSEWHERE.test(s))) {
    const pair = await shots(two, name, state);
    const found = pair ? lookFaults(pair[0], pair[1], PART).filter((f) => !OURS_ONLY.test(f)) : ['not in drawn.tsx'];
    faults.push(...found.map((fault) => `${theme} ${state}: ${fault}`));
  }
  return faults;
};

const PARTS =
  'Button Chip Segments Field Picker Switch Check Menu Face Person Company FileTile AppIcon Icon Picture Cursor';
for (const name of PARTS.split(' '))
  test(`${name} looks as it's drawn, in every state and both themes`, async ({ context }) => {
    const faults: string[] = [];
    for (const theme of THEMES) faults.push(...(await faultsIn(context, theme, name)));
    expect(faults).toEqual([]);
  });

const colorAt = (png: Buffer, x: number, y: number): number[] => {
  const picture = PNG.sync.read(png);
  const at = (y * picture.width + x) * 4;
  return [...picture.data.subarray(at, at + 3)];
};
/** The room that a shot leaves around a part. */
const AROUND = 5;
const SOME = 8;
const farApart = ([a, b]: [Shot, Shot], x: number, y: number): boolean => {
  const [one, two] = [colorAt(a.png, x + AROUND, y + AROUND), colorAt(b.png, x + AROUND, y + AROUND)];
  return one.some((value, i) => Math.abs(value - (two[i] ?? 0)) > SOME);
};

test('a helper in its tile carries no shield: it would cover an eye', async ({ context }) => {
  const two = await openBoth(context, 'dark', 'Face');
  const wrong: string[] = [];
  for (const state of ['here', 'working', 'needsYou', 'notSure', 'notLooking', 'resting']) {
    const pair = await shots(two, 'Face', state);
    // The middle of the sign on the shield, which is white.
    if (pair && farApart(pair, 32, 38)) wrong.push(state);
  }
  expect(wrong).toEqual([]);
});

test('the tile of a file runs through its two colors as drawn', async ({ context }) => {
  const two = await openBoth(context, 'dark', 'FileTile');
  const wrong: string[] = [];
  for (const state of await statesOf(two.drawn)) {
    const pair = await shots(two, 'FileTile', state);
    if (pair && (farApart(pair, 4, 20) || farApart(pair, 20, 37))) wrong.push(state);
  }
  expect(wrong).toEqual([]);
});

const brightness = (color: number[]): number => {
  const [r = 0, g = 0, b = 0] = color.map((v) =>
    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
for (const theme of THEMES)
  test(`the words on a main button can be read on ${theme}`, async ({ page }) => {
    await open(page, { theme });
    await show(page, 'Button', { label: 'New task', kind: 'primary' });
    const colorOf = (of: Locator, what: 'color' | 'backgroundColor') =>
      of.evaluate((el, name) => (getComputedStyle(el)[name].match(/\d+/g) ?? []).slice(0, 3).map(Number), what);
    const ink = brightness(await colorOf(page.getByText('New task'), 'color'));
    const ground = brightness(
      await colorOf(page.locator('[data-part="button-box"], [data-part="primary"]').last(), 'backgroundColor'),
    );
    const contrast = (Math.max(ink, ground) + 0.05) / (Math.min(ink, ground) + 0.05);
    expect(contrast).toBeGreaterThanOrEqual(4.5);
  });

test('what lies over the page throws a dark shadow on dark too, never a glow', async ({ page }) => {
  await open(page, { theme: 'dark', still: true });
  const glows: string[] = [];
  const look = async (name: string, part: string, props: Record<string, unknown>) => {
    await show(page, name, props);
    const shadow = await page
      .locator(`[data-part="${part}"]`)
      .first()
      .evaluate((el) => getComputedStyle(el).boxShadow);
    const parts =
      (/\(([^)]+)\)/.exec(shadow)?.[1] ?? '')
        .match(/[\d.]+/g)
        ?.slice(0, 3)
        .map(Number) ?? [];
    const most = shadow.includes('color(') ? 0.4 : 100;
    if (parts.some((value) => value > most)) glows.push(`${name}: ${shadow}`);
  };
  await look('Menu', 'panel', { label: 'More', items: [{ label: 'Share', icon: 'share' }] });
  await look('Picker', 'panel', { label: 'When', value: 'a', items: [{ id: 'a', label: 'Now' }], isOpen: true });
  await look('AppIcon', 'app', { label: 'Gmail' });
  expect(glows).toEqual([]);
});
