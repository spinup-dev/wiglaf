// I18-6: longer words fit. Small made-up pages, each honest or with one fault, in a language that's 40% longer and has tall letters.
import { expect, type Page, test } from '@playwright/test';
import { addMeasure } from '../../visual/lib/pages.ts';
import { longWordFaults } from '../../visual/lib/rules.ts';

/** A real address, so the scripts of the page run before it does. Nothing leaves the browser. */
const ADDRESS = 'http://sample.test/';
/** With these letters every sign is about 8.4 px wide, so a word of 7 takes 59 px. */
const LETTERS = 'margin: 20px; font: 14px/20px "Geist Mono", "DejaVu Sans Mono", "Liberation Mono", monospace';
const faultsOf = async (page: Page, body: string): Promise<string[]> => {
  await addMeasure(page);
  await page.route(ADDRESS, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="en"><body style='${LETTERS}'>${body}</body></html>`,
    }),
  );
  await page.goto(ADDRESS);
  await page.evaluate(() => document.fonts.ready);
  return longWordFaults(page);
};
const BUTTON = 'font: inherit; padding: 0; border: 0';

const HONEST: Record<string, string> = {
  'a button with room': `<button style="${BUTTON}; width: 200px; height: 36px">Send it</button>`,
  'a button that grows with its words': `<button style="${BUTTON}; padding: 0 14px; white-space: nowrap">Send it</button>`,
  'a button that had two lines from the start': `<button style="${BUTTON}; width: 60px">Send it now</button>`,
  'a text that goes on in the next line': '<p style="width: 160px">Your caterer said yes to all 80 people</p>',
  'a name that ends in three dots':
    '<div style="width: 70px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">Badges</div>',
  'two words side by side, with room':
    '<div style="display: flex; gap: 12px; width: 400px"><span>Meera</span><span>Tuesday</span></div>',
  'a small window that lies over the page':
    '<p>Pick the venue</p><div role="dialog" style="position: absolute; top: 20px; left: 20px; background: #fff">Invite</div>',
  'a word that only a screen reader says':
    '<button style="width: 36px; height: 36px"><span style="position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap">Share</span></button>',
};
const BROKEN: Record<string, { body: string; says: RegExp }> = {
  'a word that is cut': {
    body: '<div style="width: 70px; overflow: hidden; white-space: nowrap">Badges</div>',
    says: /^"Badges.*is cut$/,
  },
  'a second line that is cut, because the box has one height': {
    body: '<div style="width: 130px; height: 20px; overflow: hidden">Call the venue</div>',
    says: /^"Call.*is cut$/,
  },
  'a button that breaks into two lines': {
    body: `<button style="${BUTTON}; width: 80px">Send it</button>`,
    says: /^"Send.*breaks into two lines$/,
  },
  'a button whose words stand in a box of their own, and break': {
    body: `<div role="button" style="width: 80px"><span>Send it</span></div>`,
    says: /^"Send.*breaks into two lines$/,
  },
  'words that lie on other words': {
    body: '<div style="position: relative; height: 20px; white-space: nowrap"><span style="position: absolute; left: 0">Meera Rao</span><span style="position: absolute; left: 90px">Tuesday</span></div>',
    says: /^"Meera.*lies on "Tuesday/,
  },
  'words that stick out of their box': {
    body: '<div data-part="chip" style="width: 80px; white-space: nowrap; background: #ddd">Invited</div>',
    says: /^"chip" sticks out of its box$/,
  },
  'words that stick out of a button': {
    body: `<button style="${BUTTON}; width: 80px; white-space: nowrap">Invited</button>`,
    says: /^"Invited.*sticks out of its box$/,
  },
};

test.describe('I18-6, what fits passes', () => {
  for (const [what, body] of Object.entries(HONEST))
    test(what, async ({ page }) => {
      expect(await faultsOf(page, body)).toEqual([]);
    });
});
test.describe('I18-6, what does not fit fails and is named', () => {
  for (const [what, { body, says }] of Object.entries(BROKEN))
    test(what, async ({ page }) => {
      expect(await faultsOf(page, body)).toEqual([expect.stringMatching(says)]);
    });
  test('a chip that was cut before, and one of the same name that is cut only now', async ({ page }) => {
    const chip = (width: number): string =>
      `<div data-part="chip" style="width: ${width}px; overflow: hidden; white-space: nowrap">Badges</div>`;
    expect(await faultsOf(page, chip(40) + chip(70))).not.toEqual([]);
  });
});
test('I18-6, the made-up words are at least 40% longer, and tall', async ({ page }) => {
  await faultsOf(page, '<p>Your caterer said yes</p>');
  const words = ((await page.locator('p').textContent()) ?? '').split(' ');
  for (const [i, word] of ['Your', 'caterer', 'said', 'yes'].entries()) {
    expect(words[i]?.length).toBeGreaterThanOrEqual(word.length * 1.4);
    expect(words[i]).toMatch(/[ÅÂÄŠŽĤ]/);
  }
});
