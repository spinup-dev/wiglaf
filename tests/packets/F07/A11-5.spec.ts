// A11-5: every part in the kit works by keyboard, has a name for a screen reader, and passes axe.
// Every drawn state of every web part, in both themes, on the same stage the pictures use. The phone's kit is F08's.
import { type Browser, expect, test } from '@playwright/test';
import { themeA11yFaults } from './a11-5.ts';
import { openPartPage, partsWithStates, THEMES, type Theme } from './kit.ts';

const themeFaults = async (browser: Browser, part: string, states: string[], theme: Theme): Promise<string[]> => {
  const { context, page } = await openPartPage(browser, theme);
  try {
    return await themeA11yFaults(page, part, states, theme);
  } finally {
    await context.close();
  }
};

for (const { part, states } of partsWithStates())
  test(part, async ({ browser }) => {
    const faults = (await Promise.all(THEMES.map((theme) => themeFaults(browser, part, states, theme)))).flat();
    expect(faults).toEqual([]);
  });
