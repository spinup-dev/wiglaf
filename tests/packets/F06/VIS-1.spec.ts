// VIS-1: every screen matches its mockup in both themes. Here the checker itself is checked: a mockup passes against itself, and a planted difference fails.
import { type Browser, expect, type Page, test } from '@playwright/test';
import { PART, SCREEN, shotFaults } from '../../visual/lib/compare.ts';
import { parts, THEMES, type Theme } from '../../visual/lib/drawings.ts';
import { aloneInMockup, frameOf, keep, openMockup, openStage, shootPage, shootPart } from '../../visual/lib/pages.ts';
import { sizeOf, webScreens, withTwoPages } from './mockups.ts';
import { PART_PLANTS, type PartPlant, PLANTS, type Plant, UNNAMED_PLANTS } from './plants.ts';

const PARTS_PAGE = { width: 1440, height: 1000 };
/** Every other plant is made on the light mockup, so both themes are tried. */
const themeOf = (index: number): Theme => THEMES[index % THEMES.length] ?? 'dark';

const screenFaults = (browser: Browser, id: string, theme: Theme, change?: (page: Page) => Promise<void>) =>
  withTwoPages(browser, sizeOf(id), async (drawn, ours) => {
    for (const page of [drawn, ours]) await openMockup(page, 'screens', theme, id);
    await change?.(ours);
    return shotFaults(await shootPage(drawn), await shootPage(ours), SCREEN).faults;
  });
const plantedFaults = (browser: Browser, { screen, at, nth = 0, change }: Plant, theme: Theme): Promise<string[]> =>
  screenFaults(browser, screen, theme, (page) => page.locator(at).nth(nth).evaluate(change));
const expectAll = (faults: string[], says: RegExp[]): void => {
  for (const words of says) expect(faults).toContainEqual(expect.stringMatching(words));
};

test.describe('VIS-1, a mockup passes against itself', () => {
  for (const { id } of webScreens)
    test(id, async ({ browser }) => {
      for (const theme of THEMES) expect(await screenFaults(browser, id, theme)).toEqual([]);
    });
});

test.describe('VIS-1, a planted difference fails and is named', () => {
  for (const [i, plant] of PLANTS.entries())
    test(plant.what, async ({ browser }) => {
      expectAll(await plantedFaults(browser, plant, themeOf(i)), plant.says);
    });
  test('the dark mockup against the light one', async ({ browser }) => {
    const faults = await withTwoPages(browser, sizeOf('Tasks'), async (dark, light) => {
      await openMockup(dark, 'screens', 'dark', 'Tasks');
      await openMockup(light, 'screens', 'light', 'Tasks');
      return shotFaults(await shootPage(dark), await shootPage(light), SCREEN).faults;
    });
    expectAll(faults, [/^pane 1: ground is #F4F5F8, drawn #121317/, /^primary: words are #FFFFFF, drawn #111317/]);
  });
  test('there are 20 of them', () => {
    expect(new Set(PLANTS.map((plant) => plant.what)).size + 1).toBe(20);
  });
  for (const [i, plant] of UNNAMED_PLANTS.entries())
    test(`${plant.what}, which has no name of its own`, async ({ browser }) => {
      expectAll(await plantedFaults(browser, plant, themeOf(i)), plant.says);
    });
});

test('VIS-1, a box that is 3 px away still passes', async ({ browser }) => {
  const faults = await screenFaults(browser, 'Tasks', 'dark', (page) =>
    page.locator('[data-part="primary"]').evaluate((el) => {
      el.style.left = '3px';
    }),
  );
  expect(faults).toEqual([]);
});

const statesOf = (page: Page): Promise<string[]> =>
  page.locator('[data-state]').evaluateAll((all) => all.map((el) => el.getAttribute('data-state') ?? ''));
const partFaults = (browser: Browser, name: string, theme: Theme): Promise<string[]> =>
  withTwoPages(browser, PARTS_PAGE, async (drawn, ours) => {
    for (const page of [drawn, ours]) await openMockup(page, 'parts', theme, name);
    const states = await statesOf(drawn);
    expect(states.length).toBeGreaterThan(0);
    const faults: string[] = [];
    for (const state of states) {
      const want = await shootPart(drawn, await aloneInMockup(drawn, state));
      const got = await shootPart(ours, await aloneInMockup(ours, state));
      faults.push(...shotFaults(want, got, PART).faults.map((fault) => `${theme} ${state}: ${fault}`));
    }
    return faults;
  });
const plantedPartFaults = (browser: Browser, plant: PartPlant, theme: Theme): Promise<string[]> =>
  withTwoPages(browser, PARTS_PAGE, async (drawn, ours) => {
    for (const page of [drawn, ours]) await openMockup(page, 'parts', theme, plant.part);
    const want = await shootPart(drawn, await aloneInMockup(drawn, plant.state));
    const part = await aloneInMockup(ours, plant.state);
    await (plant.at ? part.locator(plant.at).first() : part).evaluate(plant.change);
    return shotFaults(want, await shootPart(ours, part), PART).faults;
  });

test.describe('VIS-1, a part passes against its own drawing', () => {
  for (const { name } of parts.filter((part) => part.on.includes('web')))
    test(name, async ({ browser }) => {
      for (const theme of THEMES) expect(await partFaults(browser, name, theme)).toEqual([]);
    });
});
test.describe('VIS-1, a planted difference in a part fails and is named', () => {
  for (const [i, plant] of PART_PLANTS.entries())
    test(plant.what, async ({ browser }) => {
      expectAll(await plantedPartFaults(browser, plant, themeOf(i)), plant.says);
    });
});

/** A part that was built with the classes of look.mjs, and nothing else, has to pass. */
const builtPartFaults = (browser: Browser, name: string, state: string, theme: Theme) =>
  withTwoPages(browser, PARTS_PAGE, async (drawn, ours) => {
    await openMockup(drawn, 'parts', theme, name);
    await openStage(ours, theme);
    const isThere = await ours.evaluate(([n, s]) => window.stage.part(n, s), [`sample ${name}`, state] as const);
    expect(isThere).toBe(true);
    const want = await shootPart(drawn, await aloneInMockup(drawn, state));
    return shotFaults(want, await shootPart(ours, ours.locator('#room > *').first()), PART).faults;
  });
test.describe('VIS-1, an honest part on the stage passes', () => {
  for (const [name, state] of [
    ['Button', 'plain.rest'],
    ['Field', 'empty'],
  ] as const)
    for (const theme of THEMES)
      test(`${name}, ${theme}`, async ({ browser }) => {
        expect(await builtPartFaults(browser, name, state, theme)).toEqual([]);
      });
});

/** The stage gives a page the mockup's own left bar. That frame may change nothing. */
const stagedFaults = (browser: Browser, id: string, theme: Theme): Promise<string[]> =>
  withTwoPages(browser, sizeOf(id), async (drawn, ours) => {
    await openMockup(drawn, 'screens', theme, id);
    const want = await shootPage(drawn);
    const frame = await frameOf(drawn);
    const page = await drawn.evaluate(() =>
      [...(document.body.firstElementChild?.children ?? [])]
        .filter((child) => !child.matches('[data-part="sidebar"]') && !child.querySelector('[data-part="sidebar"]'))
        .map((child) => child.outerHTML)
        .join(''),
    );
    await openStage(ours, theme);
    const isThere = await ours.evaluate(
      ([html, around]) => {
        window.samplePage = html;
        return window.stage.screen('sample page', around);
      },
      [page, frame] as const,
    );
    expect(isThere).toBe(true);
    const got = await shootPage(ours);
    const { faults, diff } = shotFaults(want, got, SCREEN);
    if (faults.length) keep(`VIS-1-${id}-${theme}`, { drawn: want.png, ours: got.png, differ: diff });
    return faults;
  });
test.describe('VIS-1, an honest page on the stage passes', () => {
  for (const id of ['Main', 'Tasks', 'Records', 'Computer'])
    test(id, async ({ browser }) => {
      for (const theme of THEMES) expect(await stagedFaults(browser, id, theme)).toEqual([]);
    });
});
