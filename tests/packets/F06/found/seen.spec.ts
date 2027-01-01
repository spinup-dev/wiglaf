// What held in a real browser. The ones that didn't are in missed.test.ts.
import { expect, test } from '@playwright/test';
import { LOOKS_HELD, RULES_HELD } from './cases.ts';
import { CLOCK_HELD } from './clock.ts';

for (const { what, run } of [...LOOKS_HELD, ...RULES_HELD, ...CLOCK_HELD])
  test(`${what} passes`, async ({ browser }) => {
    expect(await run(browser)).toEqual([]);
  });
