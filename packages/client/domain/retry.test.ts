import { expect, it } from 'vitest';
import { againAt, failuresAfter, waitBefore } from './retry.ts';

const KEYS = Array.from({ length: 50 }, (_, n) => `${(n * 7919).toString(16)}-of-this-press`);

it('waits longer after each try, between half of the longest wait and all of it', () => {
  for (const [failures, most] of [
    [0, 500],
    [1, 1000],
    [4, 8000],
    [6, 30_000],
    [500, 30_000],
  ] as const) {
    const waits = KEYS.map((key) => waitBefore(failures, key));
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(most / 2);
    expect(Math.max(...waits)).toBeLessThanOrEqual(most);
    // Not all of them at the same moment.
    expect(Math.max(...waits) - Math.min(...waits)).toBeGreaterThan(most / 5);
    expect(new Set(waits).size).toBeGreaterThan(30);
  }
  expect(waitBefore(3, 'a')).toBe(waitBefore(3, 'a'));
});

it('counts a line that falls at once as one more in vain', () => {
  expect(failuresAfter(3, 29_999)).toBe(4);
  expect(failuresAfter(3, 30_000)).toBe(0);
});

it('tries again when the server says, and never at once', () => {
  expect(againAt(9000, 5000)).toBe(9000);
  expect(againAt(1000, 5000)).toBe(6000);
});
