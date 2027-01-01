// A11-3: color never carries meaning alone. In grey, each state still has its word, sign or shape.
// Each drawn state of each web part is made grey, and two states of one part may not become the same picture.
import { type Browser, expect, type Page, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { actState, mountPart, openPartPage, partsWithStates, release, THEMES, type Theme } from './kit.ts';

type Grey = { width: number; height: number; lum: number[] };

const greyOf = (png: Buffer): Grey => {
  const image = PNG.sync.read(png);
  const lum: number[] = [];
  for (let at = 0; at < image.data.length; at += 4) {
    const alpha = (image.data[at + 3] ?? 255) / 255;
    const red = image.data[at] ?? 0;
    const green = image.data[at + 1] ?? 0;
    const blue = image.data[at + 2] ?? 0;
    lum.push(Math.round((0.2126 * red + 0.7152 * green + 0.0722 * blue) * alpha + 255 * (1 - alpha)));
  }
  return { width: image.width, height: image.height, lum };
};

const looksAlike = (one: Grey, two: Grey): boolean => {
  if (one.width !== two.width || one.height !== two.height) return false;
  return one.lum.every((value, at) => Math.abs(value - (two.lum[at] ?? 0)) <= 3);
};

const oneStateFaults = async (page: Page, part: string, state: string, theme: string): Promise<Grey | string> => {
  await mountPart(page, part, state);
  await actState(page, state);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
  const seen = await page.evaluate(() => {
    const room = document.getElementById('room');
    return { words: (room?.textContent ?? '').trim(), icons: room?.querySelectorAll('[data-icon]').length ?? 0 };
  });
  const grey = greyOf(await page.locator('#room > *').first().screenshot({ animations: 'disabled', caret: 'hide' }));
  const ground = grey.lum[0] ?? 255;
  const shape = grey.lum.filter((value) => Math.abs(value - ground) > 4).length;
  await release(page);
  if (!seen.words && seen.icons === 0 && shape < 8)
    return `${theme} ${part}.${state}: nothing in grey, no word, sign or shape`;
  return grey;
};

const sameGreyFaults = (theme: string, part: string, shots: Map<string, Grey>): string[] => {
  const names = [...shots.keys()];
  return names.flatMap((first, i) =>
    names.slice(i + 1).flatMap((second) => {
      const [one, two] = [shots.get(first), shots.get(second)];
      return one && two && looksAlike(one, two)
        ? [`${theme} ${part}: ${first} and ${second} look the same in grey; color is carrying the difference`]
        : [];
    }),
  );
};

const themeFaults = async (browser: Browser, part: string, states: string[], theme: Theme): Promise<string[]> => {
  const { context, page } = await openPartPage(browser, theme);
  try {
    const shots = new Map<string, Grey>();
    const faults: string[] = [];
    for (const state of states) {
      const result = await oneStateFaults(page, part, state, theme);
      if (typeof result === 'string') faults.push(result);
      else shots.set(state, result);
    }
    return [...faults, ...sameGreyFaults(theme, part, shots)];
  } finally {
    await context.close();
  }
};

for (const { part, states } of partsWithStates())
  test(part, async ({ browser }) => {
    const faults = (await Promise.all(THEMES.map((theme) => themeFaults(browser, part, states, theme)))).flat();
    expect(faults).toEqual([]);
  });
