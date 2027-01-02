// What the check missed in a real browser. Each one is a fault named in LOOK.md, and fails until the check is mended.
import { type Browser, chromium } from '@playwright/test';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { LOOKS_MISSED, RULES_MISSED, SECOND_LOOK } from './cases.ts';
import { CLOCK_MISSED } from './clock.ts';

const ARGS = ['--font-render-hinting=none', '--force-color-profile=srgb', '--disable-lcd-text'];
let browser: Browser | undefined;

beforeAll(async () => {
  browser = await chromium.launch({ args: ARGS });
});

afterAll(async () => {
  await browser?.close();
});

const CASES = [...LOOKS_MISSED, ...RULES_MISSED, ...CLOCK_MISSED, ...SECOND_LOOK];

for (const { what, should, run } of CASES)
  it(`${what} should ${should}`, async () => {
    if (!browser) throw new Error('the browser did not start');
    const faults = await run(browser);
    if (should === 'be found') expect(faults).not.toEqual([]);
    else expect(faults).toEqual([]);
  });
