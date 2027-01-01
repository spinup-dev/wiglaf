// VIS-7: corners come from the scale, and a thing inside another never has the bigger corner.
import { type Browser, expect, type Page, test } from '@playwright/test';
import { THEMES, type Theme } from '../../visual/lib/drawings.ts';
import { cornerFaults } from '../../visual/lib/rules.ts';
import { webScreens, withMockup } from './mockups.ts';

const faultsOf = (browser: Browser, id: string, theme: Theme, change?: (page: Page) => Promise<void>) =>
  withMockup(browser, id, theme, async (page) => {
    await change?.(page);
    return cornerFaults(page);
  });
/** A button, 36 high, in a panel whose corner is 12. */
const IN_A_PANEL = '[data-part="panel"] [data-part="button"]';
const styled = (selector: string, style: Record<string, string>) => (page: Page) =>
  page
    .locator(selector)
    .first()
    .evaluate((el, all) => {
      Object.assign(el.style, all);
    }, style);

test.describe('VIS-7, every mockup keeps to it', () => {
  for (const { id } of webScreens)
    for (const theme of THEMES)
      test(`${id}, ${theme}`, async ({ browser }) => {
        expect(await faultsOf(browser, id, theme)).toEqual([]);
      });
});

test.describe('VIS-7, a page that breaks it fails', () => {
  const plants: [what: string, selector: string, style: Record<string, string>, says: RegExp][] = [
    ['a corner of 9 px', IN_A_PANEL, { borderRadius: '9px' }, /^button has a corner of 9 px/],
    ['one corner of 9 px, and three good ones', IN_A_PANEL, { borderTopLeftRadius: '9px' }, /^button .*9 px/],
    ['a corner of 14 px around everything', '[data-part="pane"]', { borderRadius: '14px' }, /^pane .*14 px/],
    ['a bigger corner inside a smaller one', IN_A_PANEL, { borderRadius: '16px' }, /^button .*16 px.* 12$/],
    ['a smaller corner around a bigger one', '[data-part="panel"]', { borderRadius: '6px' }, /^button .*8 px.* 6$/],
    [
      'a corner of 9 px on a box with only a line',
      IN_A_PANEL,
      { borderRadius: '9px', background: 'transparent', border: '1px solid #9A9FA9' },
      /^button .*9 px/,
    ],
    [
      'a corner of 9 px on a box whose ground runs from one color to another',
      IN_A_PANEL,
      { borderRadius: '9px', background: 'linear-gradient(#4AA8FF, #1F72C4)' },
      /^button .*9 px/,
    ],
  ];
  for (const [i, [what, selector, style, says]] of plants.entries())
    test(what, async ({ browser }) => {
      const theme = THEMES[i % THEMES.length] ?? 'dark';
      const faults = await faultsOf(browser, 'Tasks', theme, styled(selector, style));
      expect(faults).toContainEqual(expect.stringMatching(says));
    });
});

test.describe('VIS-7, what may be', () => {
  for (const [what, style] of Object.entries<Record<string, string>>({
    'a round end': { borderRadius: '999px' },
    'a full circle': { borderRadius: '50%', width: '36px', padding: '0' },
    'no corner at all': { borderRadius: '0' },
    'the same corner as the box around it': { borderRadius: '12px' },
    'an odd corner on a box that nobody can see': { borderRadius: '9px', background: 'transparent' },
  }))
    test(what, async ({ browser }) => {
      expect(await faultsOf(browser, 'Tasks', 'dark', styled(IN_A_PANEL, style))).toEqual([]);
    });
  test('an odd corner inside a picture of something else', async ({ browser }) => {
    const faults = await faultsOf(browser, 'Computer', 'dark', styled('[data-picture] div', { borderRadius: '9px' }));
    expect(faults.filter((fault) => fault.includes('9 px'))).toEqual([]);
  });
});
