// VIS-1, the table in SPEC.md 16.3: each word and icon has the same place, color, size and weight, and each named box the same color.
// allThings and styleFaults in tests/visual/lib/compare.ts pass over four differences. A few hundred pixels are far under 1.5% of a screen, so nothing else finds them.
import { describe, expect, it } from 'vitest';
import { type Box, type Look, lookFaults, SCREEN, type Thing } from '../../../visual/lib/compare.ts';

const INK = [242, 243, 245, 255];
const CORAL = [255, 107, 74, 255];
const icon = (change: Partial<Thing> = {}): Thing => ({
  name: 'the icon house',
  left: 20,
  top: 20,
  width: 18,
  height: 18,
  ink: INK,
  ...change,
});
const word = (name: string, left: number): Thing => ({ ...icon(), name, left, width: 40, size: 15, weight: 400 });
const box = (change: Partial<Box> = {}): Box => ({
  name: 'button',
  left: 20,
  top: 20,
  width: 90,
  height: 36,
  corners: [8, 8, 8, 8],
  ground: [44, 47, 55, 255],
  isPicture: false,
  lines: [0, 1, 2, 3].map(() => [0, 0, 0, 0]),
  ink: null,
  type: null,
  ...change,
});
const look = (some: Partial<Look>): Look => ({ boxes: [], words: [], things: [], ...some });

describe('an icon', () => {
  it('that nobody drew is found', () => {
    const extra = icon({ name: 'the icon trash', left: 200 });
    expect(lookFaults(look({ things: [icon()] }), look({ things: [icon(), extra] }), SCREEN)).toHaveLength(1);
  });
  it('of twice the size, in the same middle, is found', () => {
    const big = icon({ left: 11, top: 11, width: 36, height: 36 });
    expect(lookFaults(look({ things: [icon()] }), look({ things: [big] }), SCREEN)).toHaveLength(1);
  });
  it('that is missing is found', () => {
    expect(lookFaults(look({ things: [icon()] }), look({}), SCREEN)).toHaveLength(1);
  });
});
// measure.js counts the words of an input among `words`, and never among `things`. Every field and composer of the kit will be a real input.
it('the words in a field are measured, or it is said that nobody did', () => {
  const drawn = look({ words: ['Your', 'email'], things: [word('Your', 20), word('email', 64)] });
  expect(lookFaults(drawn, look({ words: ['Your', 'email'] }), SCREEN)).not.toEqual([]);
});
// A ground that runs from one color to another counts as a picture, and then no color is compared. The drawing has none there.
it('a button that runs from coral to coral, where a grey one is drawn, is found', () => {
  const painted = box({ isPicture: true, ground: CORAL });
  expect(lookFaults(look({ boxes: [box()] }), look({ boxes: [painted] }), SCREEN)).not.toEqual([]);
});
