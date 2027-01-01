// APV-5: a coral button is only ever a yes, and there's at most one on a screen, apart from the website and the sign-in page.
import { type Browser, expect, type Page, test } from '@playwright/test';
import { THEMES, type Theme } from '../../visual/lib/drawings.ts';
import { coralFaults } from '../../visual/lib/rules.ts';
import { webScreens, withMockup } from './mockups.ts';

const faultsOf = (browser: Browser, id: string, theme: Theme, change?: (page: Page) => Promise<void>) =>
  withMockup(browser, id, theme, async (page) => {
    await change?.(page);
    return coralFaults(page, id);
  });
/** Puts two coral buttons on any page, whether it had one or not. */
const addTwo = (page: Page): Promise<void> =>
  page.evaluate(() => {
    for (const words of ['Send it', 'Pay it']) {
      const yes = document.createElement('div');
      yes.dataset.part = 'yes';
      yes.textContent = words;
      yes.style.cssText = 'position:fixed;top:0;width:120px;height:36px;background:#FF6B4A';
      document.body.append(yes);
    }
  });
const clone = (page: Page, change: (copy: HTMLElement) => void): Promise<void> =>
  page
    .locator('[data-part="yes"]')
    .first()
    .evaluate((el) => {
      el.after(el.cloneNode(true));
    })
    .then(() => page.locator('[data-part="yes"]').nth(1).evaluate(change));

test.describe('APV-5, every mockup keeps to it', () => {
  for (const { id } of webScreens)
    test(id, async ({ browser }) => {
      for (const theme of THEMES) expect(await faultsOf(browser, id, theme)).toEqual([]);
    });
});

test.describe('APV-5, a page that breaks it fails', () => {
  for (const theme of THEMES)
    test(`a second coral button on Main, ${theme}`, async ({ browser }) => {
      const faults = await faultsOf(browser, 'Main', theme, (page) => clone(page, () => undefined));
      expect(faults).toEqual([expect.stringMatching(/2 coral buttons .*Main/)]);
    });
  test('a second one far below, where you have to scroll', async ({ browser }) => {
    const faults = await faultsOf(browser, 'Main', 'dark', (page) =>
      clone(page, (copy) => {
        copy.style.position = 'absolute';
        copy.style.top = '3000px';
      }),
    );
    expect(faults).toHaveLength(1);
  });
  test('a plain button that someone painted coral', async ({ browser }) => {
    const faults = await faultsOf(browser, 'Main', 'dark', (page) =>
      page
        .locator('[data-part="button"]:text-is("Edit")')
        .first()
        .evaluate((el) => {
          el.style.background = '#FF6B4A';
        }),
    );
    expect(faults).toHaveLength(1);
  });
  test('two on the first visit, which is a page of the app', async ({ browser }) => {
    expect(await faultsOf(browser, 'Welcome', 'dark', addTwo)).toHaveLength(1);
  });
});

test.describe('APV-5, what may be', () => {
  test('a second one that nobody can see', async ({ browser }) => {
    const faults = await faultsOf(browser, 'Main', 'dark', (page) =>
      clone(page, (copy) => {
        copy.style.display = 'none';
      }),
    );
    expect(faults).toEqual([]);
  });
  for (const id of ['Landing', 'LandingMore', 'LandingPrices', 'SignIn'])
    test(`two on ${id}, which is the website or the sign-in page`, async ({ browser }) => {
      expect(await faultsOf(browser, id, 'dark', addTwo)).toEqual([]);
    });
});
