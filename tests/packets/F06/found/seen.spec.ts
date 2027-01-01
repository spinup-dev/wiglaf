// What was tried in a real browser.
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { ROOT } from '../../../visual/lib/drawings.ts';
import { LOOKS, RULES } from './cases.ts';
import { CLOCK } from './clock.ts';

for (const { what, should, run } of [...LOOKS, ...RULES, ...CLOCK])
  test(`${what} should ${should}`, async ({ browser }) => {
    const faults = await run(browser);
    // CI keeps this folder when something fails.
    const folder = join(ROOT, 'test-results/pictures');
    mkdirSync(folder, { recursive: true });
    appendFileSync(join(folder, 'F06-found.txt'), `${JSON.stringify({ what, should, faults: faults.slice(0, 5) })}\n`);
    expect(faults.length > 0 ? 'found' : 'passes').toBe(should === 'pass' ? 'passes' : 'found');
  });
