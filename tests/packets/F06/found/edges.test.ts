// MOV-2, movement.ts:55,72. At the last shot the old page should be gone and the new page fully visible.
import { PNG } from 'pngjs';
import { expect, it } from 'vitest';
import { PART, pixelFaults } from '../../../visual/lib/compare.ts';
import { motions } from '../../../visual/lib/drawings.ts';
import { momentFaults } from '../../../visual/lib/movement.ts';

const lastShot = (old: number, next: number, y: number) => {
  const motion = motions.find(({ id }) => id === 'page-change');
  if (!motion) throw new Error('Missing page-change');
  const part = { shown: true, text: '', opacity: 1, x: 0, y: 0, turn: 0, sx: 1, sy: 1 };
  return momentFaults(motion, 240, 'light', {
    'old-page': [{ ...part, opacity: old }],
    'new-page': [{ ...part, opacity: next, y }],
    'new-bar': [part],
  });
};

it('allows a page exactly two pixels low', () => {
  expect(lastShot(0, 1, 2)).toEqual([]);
});
it('rejects a page just beyond two pixels', () => {
  expect(lastShot(0, 1, 2.25)).not.toEqual([]);
});
it('allows exactly five percent less opacity on the new page', () => {
  expect(lastShot(0, 0.95, 0)).toEqual([]);
});
it('rejects six percent less opacity on the new page', () => {
  expect(lastShot(0, 0.94, 0)).not.toEqual([]);
});
it('rejects the old page still showing at eight percent opacity', () => {
  expect(lastShot(0.08, 1, 0)).not.toEqual([]);
});

// VIS-1, compare.ts:187. A missing solid status mark is over 1.5% of a small part (SPEC 16.3).
const picture = (side: number) => {
  const png = new PNG({ width: side, height: side });
  png.data.fill(255);
  const drawn = PNG.sync.write(png);
  for (let y = 8; y < 12; y++)
    for (let x = 8; x < 12; x++) {
      const start = (y * side + x) * 4;
      png.data.fill(0, start, start + 3);
    }
  return pixelFaults(drawn, PNG.sync.write(png), PART).faults;
};
it('rejects a solid four by four change in a 24 px part (2.78%)', () => {
  expect(picture(24)).not.toEqual([]);
});
it('allows the same mark in a 40 px part (1%)', () => {
  expect(picture(40)).toEqual([]);
});
