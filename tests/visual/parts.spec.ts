// PART-<name>-web: every state of a part beside its drawing. For hover, pressed and focus the pointer and the keyboard are real.
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';
import { PART, shotFaults } from './lib/compare.ts';
import { ourParts, THEMES, type Theme } from './lib/drawings.ts';
import { aloneInMockup, keep, openMockup, openStage, shootPart } from './lib/pages.ts';

const MOST_TABS = 20;
const act = async (page: Page, target: Locator, state: string): Promise<void> => {
  await page.mouse.move(0, 0);
  const what = /(?:^|\.)(hover|pressed|focus)$/.exec(state)?.[1];
  if (!what) return;
  if (what !== 'focus') await target.hover({ force: true });
  if (what === 'pressed') await page.mouse.down();
  for (let i = 0; what === 'focus' && i < MOST_TABS; i += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((el) => el.contains(document.activeElement))) return;
  }
};
/** Ours carries the same data-part as the drawing. A part whose drawing has none is the first thing in the room. */
const ourBox = async (page: Page, drawn: Locator): Promise<Locator> => {
  const name = await drawn.getAttribute('data-part');
  return name ? page.locator(`[data-part="${name}"]`).first() : page.locator('#room > *').first();
};

const faultsOf = async (name: string, theme: Theme, browser: Browser): Promise<string[]> => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const [mockup, ours] = [await context.newPage(), await context.newPage()];
  await openMockup(mockup, 'parts', theme, name);
  await openStage(ours, theme);
  const states = await mockup
    .locator('[data-state]')
    .evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset.state ?? ''));
  const faults: string[] = [];
  for (const state of states) {
    if (!(await ours.evaluate(([n, s]) => window.stage.part(n, s), [name, state] as const))) {
      faults.push(`${state}: not built: no drawn.tsx holds it out`);
      continue;
    }
    const drawn = await aloneInMockup(mockup, state);
    const box = await ourBox(ours, drawn);
    if (!(await box.count())) {
      faults.push(`${state}: nothing is marked data-part="${await drawn.getAttribute('data-part')}"`);
      continue;
    }
    await act(ours, box, state);
    const [want, got] = [await shootPart(mockup, drawn), await shootPart(ours, box)];
    await ours.mouse.up();
    const found = shotFaults(want, got, PART);
    if (found.faults.length)
      keep(`PART-${name}-${theme}-${state}`, { drawn: want.png, ours: got.png, differ: found.diff });
    faults.push(...found.faults.map((fault) => `${theme} ${state}: ${fault}`));
  }
  await context.close();
  return faults;
};

for (const part of ourParts)
  test(`PART-${part.name}-web`, async ({ browser }) => {
    const faults = await Promise.all(THEMES.map((theme) => faultsOf(part.name, theme, browser)));
    expect(faults.flat()).toEqual([]);
  });
