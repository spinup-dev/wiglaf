// PIC-<screen>-<theme>: our page beside its mockup, in the frame of the mockup's own left bar.
import { expect, test } from '@playwright/test';
import { SCREEN, shotFaults } from './lib/compare.ts';
import { ourScreens, type Screen, THEMES, type Theme } from './lib/drawings.ts';
import { frameOf, keep, openMockup, openStage, settingsOf, shootPage } from './lib/pages.ts';
import { coralFaults, cornerFaults, longWordFaults } from './lib/rules.ts';

/** Search lies over Today. */
const UNDER: Record<string, string> = { Search: 'Main' };

for (const screen of ourScreens)
  for (const theme of THEMES)
    test(`PIC-${screen.id}-${theme}`, async ({ browser }) => {
      expect(await faultsOf(screen, theme, browser)).toEqual([]);
    });

const faultsOf = async (
  screen: Screen,
  theme: Theme,
  browser: import('@playwright/test').Browser,
): Promise<string[]> => {
  const { viewport, time } = settingsOf(screen);
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', timezoneId: 'Asia/Kolkata' });
  const [drawn, ours] = [await context.newPage(), await context.newPage()];
  await openMockup(drawn, 'screens', theme, screen.id);
  const want = await shootPage(drawn);
  const under = UNDER[screen.id];
  if (under) await openMockup(drawn, 'screens', theme, under);
  const frame = await frameOf(drawn, Boolean(under));
  await ours.clock.setFixedTime(time);
  await openStage(ours, theme);
  const isThere = await ours.evaluate(([id, html]) => window.stage.screen(id, html), [screen.id, frame] as const);
  if (!isThere) return [`not built: no drawn.tsx holds out the screen ${screen.id}`];
  const got = await shootPage(ours);
  const { faults, diff } = shotFaults(want, got, SCREEN);
  const where = faults.length
    ? keep(`PIC-${screen.id}-${theme}`, { drawn: want.png, ours: got.png, differ: diff })
    : undefined;
  return [
    ...faults,
    ...(await coralFaults(ours, screen.id)),
    ...(await cornerFaults(ours)),
    ...(await longWordFaults(ours)),
    ...(where ? [`Look at ${where}`] : []),
  ];
};
