// MOVE-<id>-<packet>: each part that moves is where design/motion.json says, at every moment of `shots`.
import { expect, test } from '@playwright/test';
import { ourMotions, THEMES } from './lib/drawings.ts';
import { movementFaults } from './lib/play.ts';

for (const { motion, packet } of ourMotions)
  test(`MOVE-${motion.id}-${packet}`, async ({ browser }) => {
    const faults = await Promise.all(THEMES.map((theme) => movementFaults(browser, motion, theme)));
    expect(faults.flat()).toEqual([]);
  });
