// What was tried in a real browser. Each case gives the faults that the check names, and says if there should be any.
// seen.spec.ts runs the ones that held, and missed.test.ts the ones that didn't.
import type { Browser, Page } from '@playwright/test';
import { lookFaults, PART, SCREEN, shotFaults } from '../../../visual/lib/compare.ts';
import { frameOf, openMockup, shootPage } from '../../../visual/lib/pages.ts';
import { coralFaults, cornerFaults, longWordFaults } from '../../../visual/lib/rules.ts';
import { sizeOf, withMockup, withTwoPages } from '../mockups.ts';
import { type Case, open, small } from './made.ts';

type Change = (page: Page) => Promise<unknown>;

/** A mockup beside itself, with one thing changed in the second. */
const changed =
  (id: string, change: Change) =>
  (browser: Browser): Promise<string[]> =>
    withTwoPages(browser, sizeOf(id), async (drawn, ours) => {
      for (const page of [drawn, ours]) await openMockup(page, 'screens', 'dark', id);
      await change(ours);
      return shotFaults(await shootPage(drawn), await shootPage(ours), SCREEN).faults;
    });
/** A rule that holds for every page, asked of a mockup after a change. */
const ruled = (id: string, change: Change, rule: (page: Page) => Promise<string[]>) => (browser: Browser) =>
  withMockup(browser, id, 'dark', async (page) => {
    await change(page);
    return rule(page);
  });
const style =
  (at: string, css: string): Change =>
  (page) =>
    page
      .locator(at)
      .first()
      .evaluate((el, text) => {
        (el as HTMLElement).style.cssText += `;${text}`;
      }, css);
const add =
  (html: string): Change =>
  (page) =>
    page.evaluate((text) => document.body.insertAdjacentHTML('beforeend', text), html);

const beside = (drawn: string, ours: string) => (browser: Browser) =>
  withTwoPages(browser, { width: 600, height: 400 }, async (one, two) => {
    await open(one, drawn);
    await open(two, ours);
    const [want, got] = [
      await one.evaluate(() => window.measure.look()),
      await two.evaluate(() => window.measure.look()),
    ];
    return lookFaults(want, got, PART);
  });
/** Two small pages side by side, compared as the real check compares a picture: boxes, words and pixels. */
const besideShots = (drawn: string, ours: string) => (browser: Browser) =>
  withTwoPages(browser, { width: 600, height: 400 }, async (one, two) => {
    await open(one, drawn);
    await open(two, ours);
    return shotFaults(await shootPage(one), await shootPage(two), SCREEN).faults;
  });

/** What Tailwind's sr-only writes, and much the same as what Base UI puts on the input behind a switch or a check. */
const FOR_A_READER =
  'position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border-width: 0';
const CHECK = (inside: string): string =>
  `<div data-part="check" style="position: relative; width: 20px; height: 20px; background: #888">${inside}</div>`;
/** The words of the box you write in, in a real field. */
const intoField =
  (css: string): Change =>
  (page) =>
    page.locator('[data-part="composer"]').evaluate((el, text) => {
      const words = [...el.querySelectorAll('div')].find((one) => !one.children.length && one.textContent?.trim());
      if (!words) throw new Error('the composer has no words');
      const field = Object.assign(document.createElement('input'), { value: words.textContent ?? '' });
      field.style.cssText = `all: unset; display: block; width: 100%; ${text}`;
      words.replaceChildren(field);
    }, css);

export const LOOKS_HELD: Case[] = [
  { what: 'the words of a field as they are drawn', should: 'pass', run: changed('Tasks', intoField('')) },
];

export const LOOKS_MISSED: Case[] = [
  {
    what: 'a button that is half see-through, as if it were switched off',
    should: 'be found',
    run: changed('Tasks', style('[data-part="primary"]', 'opacity: 0.5')),
  },
  {
    what: 'a button whose words lie under a box of its own color',
    should: 'be found',
    run: changed('Tasks', (page) =>
      page.locator('[data-part="primary"]').evaluate((el) => {
        const lid = document.createElement('div');
        lid.style.cssText = 'position: absolute; inset: 0; border-radius: 8px; background: #F2F3F5';
        el.append(lid);
      }),
    ),
  },
  {
    what: 'a button whose words lie under a lid that runs from its color to its color',
    should: 'be found',
    run: changed('Tasks', (page) =>
      page.locator('[data-part="primary"]').evaluate((el) => {
        const lid = document.createElement('div');
        lid.style.cssText =
          'position: absolute; inset: 0; border-radius: 8px; background: linear-gradient(#F2F3F5, #F2F3F5)';
        el.append(lid);
      }),
    ),
  },
  {
    what: 'a named box whose ancestor is half see-through',
    should: 'be found',
    run: besideShots(
      '<div data-part="button" style="width:20px;height:20px;background:#FF6B4A"></div>',
      '<div style="opacity:0.5"><div data-part="button" style="width:20px;height:20px;background:#FF6B4A"></div></div>',
    ),
  },
  {
    what: 'a named box whose only see-through is a filter',
    should: 'be found',
    run: besideShots(
      '<div data-part="button" style="width:20px;height:20px;background:#FF6B4A"></div>',
      '<div data-part="button" style="width:20px;height:20px;background:#FF6B4A;filter:opacity(0.5)"></div>',
    ),
  },
  {
    what: 'the words of a field in coral and 20 px',
    should: 'be found',
    run: changed('Tasks', intoField('color: #FF6B4A; font-size: 20px')),
  },
  {
    what: 'a sentence that only a screen reader says',
    should: 'pass',
    run: changed('Tasks', add(`<div role="status" style="${FOR_A_READER}">Find 5 photographers is done</div>`)),
  },
  {
    what: 'a check with the input behind it that forms need',
    should: 'pass',
    run: beside(CHECK(''), CHECK(`<input type="checkbox" aria-hidden="true" style="${FOR_A_READER}">`)),
  },
  {
    what: 'a live screen gets its folded bar from the mockup',
    should: 'pass',
    run: (browser) =>
      withMockup(browser, 'LiveCall', 'dark', async (page) =>
        (await frameOf(page)).includes('data-part="rail"') ? [] : ['the frame of LiveCall has no bar'],
      ),
  },
];

const CORAL = 'width: 120px; height: 36px';
const BUTTON = 'font: inherit; padding: 0; border: 0';
const IN_A_PANEL = '[data-part="panel"] [data-part="button"]';
export const RULES_HELD: Case[] = [
  {
    what: 'longer words in a button that grows, in a box that scrolls sideways',
    should: 'pass',
    run: small(
      `<div style="width: 400px; overflow-x: auto"><button style="${BUTTON}; white-space: nowrap">Send it</button></div>`,
      longWordFaults,
    ),
  },
];

export const RULES_MISSED: Case[] = [
  {
    what: 'a second coral button whose color runs from coral to coral',
    should: 'be found',
    run: ruled(
      'Main',
      add(
        `<button style="position: fixed; top: 0; ${CORAL}; background: linear-gradient(#FF6B4A, #FF6B4A)">Pay it</button>`,
      ),
      (page) => coralFaults(page, 'Main'),
    ),
  },
  {
    what: 'a second coral button whose color is on a box inside it',
    should: 'be found',
    run: ruled(
      'Main',
      add(
        `<button style="position: fixed; top: 0; padding: 0; border: 0; background: none"><span style="display: block; ${CORAL}; background: #FF6B4A">Pay it</span></button>`,
      ),
      (page) => coralFaults(page, 'Main'),
    ),
  },
  {
    what: 'a corner of 9 px on a box whose line is a ring, as ring-1 of Tailwind makes it',
    should: 'be found',
    run: ruled(
      'Tasks',
      style(IN_A_PANEL, 'border-radius: 9px; background: transparent; box-shadow: 0 0 0 1px #9A9FA9'),
      cornerFaults,
    ),
  },
  {
    what: 'longer words that go on below a chip of one height',
    should: 'be found',
    run: small(
      '<div data-part="chip" style="width: 130px; height: 20px; background: #ddd">Call the venue</div>',
      longWordFaults,
    ),
  },
  {
    what: 'longer words that are cut by the box around theirs',
    should: 'be found',
    run: small(
      '<div style="width: 70px; overflow: hidden"><span style="white-space: nowrap">Badges</span></div>',
      longWordFaults,
    ),
  },
  {
    what: 'a longer hint that has no room in its field',
    should: 'be found',
    run: small(
      `<div data-part="field"><input placeholder="Your work email" style="${BUTTON}; width: 140px"></div>`,
      longWordFaults,
    ),
  },
  {
    what: 'a longer hint that has no room in a password field',
    should: 'be found',
    run: small(
      `<div data-part="field"><input type="password" placeholder="Your work email" style="${BUTTON}; width: 140px"></div>`,
      longWordFaults,
    ),
  },
  {
    what: 'longer words in a submit input that have no room',
    should: 'be found',
    run: small(
      `<input type="submit" value="Your work email" style="${BUTTON}; width: 140px; font: 14px sans-serif">`,
      longWordFaults,
    ),
  },
];

// VIS-1, SPEC 16.3. Compare the actual pixels as well as the named box.
export const SECOND_LOOK: Case[] = [
  ...['font-family: monospace', 'transform: translateX(7px)', 'background: coral'].map(
    (css): Case => ({
      what: `Tasks primary with ${css}`,
      should: 'be found',
      run: changed('Tasks', style('[data-part="primary"]', css)),
    }),
  ),
  {
    what: 'Tasks in the opposite theme',
    should: 'be found',
    run: changed('Tasks', (page) => openMockup(page, 'screens', 'light', 'Tasks')),
  },
  // APV-5, rules.js:138 painted: native submit controls are also buttons.
  {
    what: 'a second coral button made with input type submit',
    should: 'be found',
    run: ruled(
      'Main',
      add(`<input type="submit" value="Send" style="position:fixed;top:0;${CORAL};background:#FF6B4A">`),
      (page) => coralFaults(page, 'Main'),
    ),
  },
  // I18-6, rules.js:90 stretch: each label stays on one line but the button breaks into two.
  {
    what: 'a button whose two labels wrap onto separate rows',
    should: 'be found',
    run: small(
      `<button style="${BUTTON};display:flex;flex-wrap:wrap;width:11ch"><span>Send</span><span>today</span></button>`,
      async (page) => {
        const rows = () =>
          page.locator('span').evaluateAll((els) => new Set(els.map((el) => el.getBoundingClientRect().top)).size);
        const before = await rows();
        const faults = await longWordFaults(page);
        if (before !== 1 || (await rows()) !== 2) throw new Error('The labels did not wrap as intended');
        return faults;
      },
    ),
  },
];
