// BLK-7: each page has its seven states: loading, empty, working, offline, not allowed, limit reached, failed. For each page, in
// both themes, against the drawing of that state on `States`. The page is the sample's, and the kit's PageState draws it.
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';
import { PART, shotFaults } from '../../visual/lib/compare.ts';
import { THEMES, type Theme } from '../../visual/lib/drawings.ts';
import { keep, openMockup, openStage, shootPart } from '../../visual/lib/pages.ts';
import { PAGE, STATES, type StateName } from './drawn/states.ts';

const NAMES = Object.keys(STATES) as StateName[];
const VIEW = { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' } as const;

/** The panel under these words on the board, alone on the board's own ground, where ours will stand, and as wide as it was. */
const drawnPanel = async (page: Page, theme: Theme, board: string): Promise<Locator> => {
  await openMockup(page, 'screens', theme, 'States');
  await page
    .getByText(board, { exact: true })
    .locator('xpath=following-sibling::*[@data-part="panel"]')
    .evaluate((panel: HTMLElement) => {
      panel.style.width = `${panel.getBoundingClientRect().width}px`;
      const ground = document.body.firstElementChild as HTMLElement;
      Object.assign(ground.style, { display: 'block', padding: '60px', width: 'auto' });
      ground.replaceChildren(panel);
    });
  return page.locator('[data-part="panel"]');
};
const ourPanel = async (page: Page, theme: Theme, state: StateName): Promise<Locator> => {
  await openStage(page, theme);
  const isThere = await page.evaluate(([part, name]) => window.stage.part(part, name), [PAGE, state] as const);
  if (!isThere) throw new Error('not built: F09. packages/block-kit/web/index.tsx gives no PageState');
  await page.addStyleTag({ content: 'html, body { background: var(--background) }' });
  const panel = page.locator('#room [data-part="panel"]');
  // Grey shapes come after 200 ms, never before.
  await expect(panel.locator('*').first()).toBeVisible();
  return panel;
};
const inPage = async <T>(browser: Browser, what: (page: Page) => Promise<T>): Promise<T> => {
  const context = await browser.newContext(VIEW);
  try {
    return await what(await context.newPage());
  } finally {
    await context.close();
  }
};

for (const state of NAMES)
  for (const theme of THEMES)
    test(`BLK-7, ${state}, ${theme}`, async ({ browser }) => {
      const ours = await inPage(browser, async (page) => shootPart(page, await ourPanel(page, theme, state)));
      const drawn = await inPage(browser, async (page) =>
        shootPart(page, await drawnPanel(page, theme, STATES[state].board)),
      );
      const { faults, diff } = shotFaults(drawn, ours, PART);
      if (faults.length) keep(`BLK-7-${state}-${theme}`, { drawn: drawn.png, ours: ours.png, differ: diff });
      expect(faults).toEqual([]);
    });

for (const state of NAMES.filter((name) => STATES[name].buttons.length))
  test(`BLK-7, ${state}, its buttons answer the keyboard`, async ({ browser }) => {
    await inPage(browser, async (page) => {
      const panel = await ourPanel(page, 'dark', state);
      await expect(panel.getByRole('button')).toHaveText([...STATES[state].buttons]);
      for (const label of STATES[state].buttons) {
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(page).toHaveTitle(label);
      }
    });
  });
