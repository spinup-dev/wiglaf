// VIS-1: "different pixels: at most 1.5%", and "a box has the same color". pixelFaults in tests/visual/lib/compare.ts asks pixelmatch with a threshold
// of 0.1, and that passes over a grey that is up to 24 of 255 away in the dark and 29 in the light. All dark grounds of tokens.json lie closer
// together than that. lookFaults measures only boxes with a name. So a box without one may have any ground, or none.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { pixelFaults, SCREEN } from '../../../visual/lib/compare.ts';
import { colorsOf, type Theme } from '../../../visual/lib/drawings.ts';
import { HERE } from '../built.ts';

const numbersOf = (hex: string): number[] => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
/** The picture of a mockup with every pixel of one token painted in another one. */
const repainted = (png: Buffer, from: number[], to: number[]): { picture: Buffer; share: number } => {
  const all = PNG.sync.read(png);
  let count = 0;
  for (let i = 0; i < all.data.length; i += 4) {
    if (from.some((v, side) => all.data[i + side] !== v)) continue;
    for (const [side, v] of to.entries()) all.data[i + side] = v;
    count += 1;
  }
  return { picture: PNG.sync.write(all), share: count / (all.width * all.height) };
};
const faultsOf = (screen: string, theme: Theme, from: string, to: string): string[] => {
  const want = readFileSync(join(HERE, `design/screens/web/${theme}/${screen}.png`));
  const colors = colorsOf(theme);
  const [one = '', two = ''] = [colors.get(from), colors.get(to)];
  const { picture, share } = repainted(want, numbersOf(one), numbersOf(two));
  // Otherwise nothing was planted, and a green test would prove nothing.
  expect(share).toBeGreaterThan(0.03);
  return pixelFaults(want, picture, SCREEN).faults;
};

describe('another ground under much of a page', () => {
  it.each([
    ['Landing', 'dark', 'background', 'fill'], // the page itself, 64% of the picture
    ['Tasks', 'dark', 'fill', 'pane'], // every filled row and field without its fill, 5%
    ['Tasks', 'light', 'panel', 'pane'], // every panel gone into the pane, 19%
  ] as const)('%s, %s: %s in the color of %s is found', (screen, theme, from, to) => {
    expect(faultsOf(screen, theme, from, to)).not.toEqual([]);
  });
  it('is found when it is as far away as the letters are', () => {
    expect(faultsOf('Landing', 'dark', 'background', 'ink')).not.toEqual([]);
  });
});
