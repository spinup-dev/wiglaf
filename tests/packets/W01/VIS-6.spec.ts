// VIS-6: nothing of the browser's own look shows: no blue or underlined link, and no edge of another color at 320, 360, 390, 393, 412
// and 430 px, in both themes. The picture is taken with as many dots as a phone of that width has, since a thin edge often comes from there.
import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { THEMES, type Theme } from '../../visual/lib/drawings.ts';
import { expect, TASK, TODAY, test } from './app.ts';
import { given } from './worlds.ts';

/** Width, height and dots for each px. */
const PHONES = [
  [320, 568, 2],
  [360, 780, 3],
  [390, 844, 3],
  [393, 852, 3],
  [412, 915, 2.625],
  [430, 932, 3],
] as const;

const linkFaults = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const nameOf = (el: Element): string => el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '';
    /** What a browser gives to links that nobody styled: not visited, visited, pressed, and on a dark page. */
    const plain = Object.assign(document.createElement('a'), { href: '/nowhere' });
    plain.style.cssText = 'all: revert';
    document.body.append(plain);
    const own = new Set([getComputedStyle(plain).color, 'rgb(0, 0, 238)', 'rgb(85, 26, 139)', 'rgb(255, 0, 0)']);
    plain.remove();
    const isBlue = (el: Element): boolean =>
      [el, ...el.querySelectorAll('*')].some(
        (one) => own.has(getComputedStyle(one).color) && one.textContent?.trim() !== '',
      );
    const isUnderlined = (el: Element): boolean =>
      [el, ...el.querySelectorAll('*')].some((one) => getComputedStyle(one).textDecorationLine.includes('underline'));
    const links = [...document.querySelectorAll('a')].filter((el) => el.checkVisibility());
    return [
      ...(links.length ? [] : ['there is no link on the page']),
      ...links.filter(isBlue).map((el) => `the link "${nameOf(el)}" has the browser's color`),
      ...links.filter(isUnderlined).map((el) => `the link "${nameOf(el)}" is underlined`),
    ];
  });
/** The other things a browser draws by itself: its letters, its buttons and its ring around what has the focus. */
const ownLookFaults = async (page: Page): Promise<string[]> => {
  const still = await page.evaluate(() => {
    const nameOf = (el: Element): string => el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '';
    const all = [...document.body.querySelectorAll('*')].filter((el) => el.checkVisibility());
    const hasWords = (el: Element): boolean =>
      [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    return [
      ...all
        .filter((el) => hasWords(el) && !/^["']?(Geist|Noto)/.test(getComputedStyle(el).fontFamily))
        .map((el) => `"${nameOf(el)}" is in ${getComputedStyle(el).fontFamily}`),
      ...all
        .filter((el) => el.matches('button, input, select, textarea'))
        .filter((el) => /outset|inset/.test(getComputedStyle(el).borderStyle))
        .map((el) => `"${nameOf(el)}" has the browser's own edge`),
    ];
  });
  const rings: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const at = document.activeElement;
      return at && at !== document.body && getComputedStyle(at).outlineStyle === 'auto'
        ? at.outerHTML.slice(0, 80)
        : '';
    });
    if (ring) rings.push(`the browser's own ring is around ${ring}`);
  }
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  return [...still, ...rings];
};

const APART = 4;
/** Just past the 8 px that a browser leaves around a page by itself. */
const INSIDE_PX = 9;
/** An edge is a strip, not the end of one line that reaches the side. */
const STRIP_PX = 24;
type Dot = { x: number; y: number };
const edgeFaults = (png: PNG, dots: number): string[] => {
  const at = ({ x, y }: Dot): number[] => {
    const i = (png.width * Math.min(y, png.height - 1) + Math.min(x, png.width - 1)) * 4;
    return [...png.data.subarray(i, i + 3)];
  };
  const isOther = (a: Dot, b: Dot): boolean => {
    const inner = at(b);
    return at(a).some((value, i) => Math.abs(value - (inner[i] ?? 0)) > APART);
  };
  const [right, bottom, deep] = [png.width - 1, png.height - 1, Math.round(INSIDE_PX * dots)];
  const sides: [string, number, (n: number) => [Dot, Dot]][] = [
    [
      'left',
      png.height,
      (y) => [
        { x: 0, y },
        { x: deep, y },
      ],
    ],
    [
      'right',
      png.height,
      (y) => [
        { x: right, y },
        { x: right - deep, y },
      ],
    ],
    [
      'top',
      png.width,
      (x) => [
        { x, y: 0 },
        { x, y: deep },
      ],
    ],
    [
      'bottom',
      png.width,
      (x) => [
        { x, y: bottom },
        { x, y: bottom - deep },
      ],
    ],
  ];
  return sides.flatMap(([side, length, pair]) => {
    let [run, longest] = [0, 0];
    for (let n = 0; n < length; n += 1) {
      run = isOther(...pair(n)) ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    return longest > STRIP_PX * dots ? [`the ${side} edge has another color for ${Math.round(longest / dots)} px`] : [];
  });
};
/** What a phone shows around the page when it's pulled past its end. The page's own color has to go on there. */
const groundFaults = async (page: Page, png: PNG): Promise<string[]> => {
  const ground = await page.evaluate(() => {
    const colors = [document.documentElement, document.body].map((el) => getComputedStyle(el).backgroundColor);
    return colors.find((color) => !/^rgba\(.*, 0\)$/.test(color)) ?? 'none';
  });
  const wanted = [...png.data.subarray(0, 3)];
  const got = (ground.match(/[\d.]+/g) ?? []).map(Number);
  const isSame = got.length >= 3 && wanted.every((value, i) => Math.abs(value - (got[i] ?? 0)) <= APART);
  return isSame ? [] : [`past the end of the page it is ${ground}, and the page is rgb(${wanted.join(', ')})`];
};

const isDark = (png: PNG): boolean => (png.data[0] ?? 0) + (png.data[1] ?? 0) + (png.data[2] ?? 0) < 380;
const faultsOf = async (page: Page, theme: Theme, dots: number): Promise<string[]> => {
  const looks = [...(await linkFaults(page)), ...(await ownLookFaults(page))];
  const png = PNG.sync.read(await page.screenshot({ animations: 'disabled', caret: 'hide' }));
  const isRight = isDark(png) === (theme === 'dark');
  return [
    ...(isRight ? [] : [`the page isn't ${theme}`]),
    ...looks,
    ...edgeFaults(png, dots),
    ...(await groundFaults(page, png)),
  ];
};

for (const theme of THEMES)
  test(`VIS-6: ${theme}`, async ({ app }) => {
    const found = new Map<string, string[]>();
    for (const [width, height, dots] of PHONES)
      for (const path of [TODAY, TASK]) {
        // The phone itself is set to the other theme, so what the browser picks by itself is seen.
        const colorScheme = theme === 'dark' ? 'light' : 'dark';
        const phone = { viewport: { width, height }, deviceScaleFactor: dots, isMobile: true, hasTouch: true };
        const page = await app.open({
          path,
          given: given({ theme }),
          context: { ...phone, colorScheme, reducedMotion: 'reduce' },
        });
        for (const fault of await faultsOf(page, theme, dots))
          found.set(fault, [...(found.get(fault) ?? []), `${path} at ${width} px`]);
      }
    expect([...found].map(([fault, places]) => `${fault}: ${places.join(', ')}`)).toEqual([]);
  });
