// A11-5: every part in the kit works by keyboard, has a name for a screen reader, and passes axe.
// Every drawn state of every web part, in both themes, on the same stage the pictures use. The phone's kit is F08's.
import { type Browser, expect, type Page, test } from '@playwright/test';
import { a11yFaults } from './a11-5.ts';
import { openPartPage, partsWithStates, showPart, THEMES, type Theme } from './kit.ts';

const themeFaults = async (browser: Browser, part: string, states: string[], theme: Theme): Promise<string[]> => {
  const { context, page } = await openPartPage(browser, theme);
  try {
    return await a11yFaults(page, `${theme} ${part}`, states, showPart(part));
  } finally {
    await context.close();
  }
};

for (const { part, states } of partsWithStates())
  test(part, async ({ browser }) => {
    const faults = (await Promise.all(THEMES.map((theme) => themeFaults(browser, part, states, theme)))).flat();
    expect(faults).toEqual([]);
  });

// Planted cases, which need no part: one for each thing the check above says it finds, and honest ones that it lets through.
const PRESS = '<button type="button">Send</button>';
const SQUARE = '<path d="M2 2h12v12H2z"/>';
const PLANTS: [what: string, html: string, faults: string[]][] = [
  ['a part that draws nothing', '', ['nothing is on the stage']],
  [
    'an image with no alt',
    '<div><img src="data:," width="9" height="9"></div>',
    ['an image has no alt', 'axe image-alt at img'],
  ],
  [
    'an svg that is neither hidden nor named',
    `<p>Mail <svg width="16" height="16">${SQUARE}</svg></p>`,
    ['an svg is neither hidden nor given a role and a name'],
  ],
  [
    'an svg that says it is an image, and not of what',
    `<p>Mail <svg role="img" width="16" height="16">${SQUARE}</svg></p>`,
    ['an svg image has no name', 'axe svg-img-alt at svg'],
  ],
  [
    'an order of its own for Tab',
    '<button type="button" tabindex="3">Send</button>',
    ['Send has tabindex 3; only 0 or -1', 'axe tabindex at button'],
  ],
  [
    'a control inside what is hidden',
    `<div aria-hidden="true">${PRESS}</div>`,
    ['Send can get focus while inside aria-hidden', 'axe aria-hidden-focus at div[aria-hidden="true"]'],
  ],
  [
    'a control inside another',
    '<div role="button" tabindex="0" onkeydown="this.click()">Row <button type="button">Send</button></div>',
    ['Send is a control inside another control', 'axe nested-interactive at div[role="button"]'],
  ],
  ['one id twice', '<div><p id="a">One</p><p id="a">Two</p></div>', ['id "a" appears 2 times']],
  [
    'a button with no name',
    '<button type="button" data-part="close"></button>',
    ['close has no name for a screen reader', 'axe button-name at button'],
  ],
  [
    'a field with no name',
    '<input type="text" data-part="field">',
    ['field has no name for a screen reader', 'axe label at input'],
  ],
  ['a focus nobody sees', '<button type="button" style="outline:none">Send</button>', ['Send has no visible focus']],
  [
    'a control that is off and still gets the focus',
    '<button type="button" aria-disabled="true">Send</button>',
    ['Send is disabled yet gets focus'],
  ],
  [
    'a control that Tab passes over',
    '<button type="button" tabindex="-1">Send</button>',
    ['Send cannot be reached with Tab'],
  ],
  [
    'a button that only the pointer can press',
    '<div role="button" tabindex="0">Send</div>',
    ['Send does nothing with Enter or Space'],
  ],
  [
    'words too faint to read, which only axe sees',
    '<p style="color:#bbb;background:#fff">Sent at noon</p>',
    ['axe color-contrast at p'],
  ],
  [
    'a role that does not exist, which only axe sees',
    '<div role="buton">Sent at noon</div>',
    ['axe aria-roles at div[role="buton"]'],
  ],
];
// An open dialog as a library draws it: a box that only a script gives the focus to, and a guard at each end.
const goTo = (id: string): string => `document.getElementById('${id}').focus()`;
const guard = (onFocus: string): string =>
  `<span tabindex="0" aria-hidden="true" style="position:fixed;width:1px;height:1px;overflow:hidden" onfocus="${onFocus}"></span>`;
const TWO = '<button type="button" id="keep">Keep it</button><button type="button" id="drop">Delete</button>';
type Around = { before?: string; after?: string; box?: string };
const dialog = (inside: string, around: Around = {}): string => {
  const { before = guard(goTo('drop')), after = guard(goTo('keep')) } = around;
  const box = around.box ?? 'role="dialog" aria-modal="true" aria-label="Delete it?" tabindex="-1"';
  return `<div style="display:contents">${before}<div ${box}>${inside}</div>${after}</div>`;
};
const OUTSIDE = '<button type="button" id="out">Back</button>';
const HIDDEN = 'span can get focus while inside aria-hidden';
const NAMELESS = 'span has no name for a screen reader';
const DIALOGS: [what: string, html: string, faults: string[]][] = [
  [
    'a guard that keeps the focus',
    dialog(TWO, { after: guard('') }),
    [HIDDEN, NAMELESS, 'Keep it cannot be reached with Tab', 'Tab leaves the open dialog'],
  ],
  [
    'a guard that keeps the focus and says itself that it was seen to work',
    dialog(TWO, { after: guard('').replace('<span', '<span data-f07-guard') }),
    [HIDDEN, NAMELESS, 'Keep it cannot be reached with Tab', 'Tab leaves the open dialog'],
  ],
  [
    'a guard that sends the focus out of the dialog',
    dialog(TWO, { after: guard(goTo('out')) }) + OUTSIDE,
    [
      HIDDEN,
      NAMELESS,
      'Keep it cannot be reached with Tab',
      'span cannot be reached with Tab',
      'Tab leaves the open dialog',
    ],
  ],
  [
    'a guard that sends the focus to the box and to nothing in it',
    dialog(TWO, { after: guard('this.previousElementSibling.focus()') }),
    [HIDDEN, NAMELESS, 'span cannot be reached with Tab'],
  ],
  [
    'a guard that stands beside no dialog',
    `<div>${guard(goTo('out'))}${OUTSIDE}</div>`,
    [HIDDEN, NAMELESS, 'span cannot be reached with Tab'],
  ],
  [
    'a dialog that lets Tab out',
    dialog(TWO, { before: '', after: '' }),
    ['Tab leaves the open dialog', 'Shift+Tab leaves the open dialog'],
  ],
  [
    'an open dialog that Tab leaves for the page behind it, as ours once did',
    `<button type="button">Before</button>${dialog(TWO, { before: '', after: '' })}${OUTSIDE}`,
    ['Tab leaves the open dialog', 'Shift+Tab leaves the open dialog'],
  ],
  ['a dialog that lets Tab out backwards', dialog(TWO, { before: '' }), ['Shift+Tab leaves the open dialog']],
  [
    'a real button inside aria-hidden, in a dialog',
    dialog(`${TWO}<div aria-hidden="true">${PRESS}</div>`),
    ['Send can get focus while inside aria-hidden'],
  ],
  [
    'a real button that hands the focus on like a guard',
    dialog(TWO, { after: `<button type="button" aria-hidden="true" tabindex="0" onfocus="${goTo('keep')}"></button>` }),
    [
      'button can get focus while inside aria-hidden',
      'button has no name for a screen reader',
      'button cannot be reached with Tab',
    ],
  ],
  [
    'a hidden thing with words that hands the focus on like a guard',
    dialog(TWO, { after: `<span tabindex="0" aria-hidden="true" onfocus="${goTo('keep')}">More</span>` }),
    ['More can get focus while inside aria-hidden', 'More cannot be reached with Tab'],
  ],
  [
    'something to press with tabindex -1, in a dialog',
    dialog(`${TWO}<div tabindex="-1" onclick="this.remove()">Send</div>`),
    ['Send cannot be reached with Tab'],
  ],
  [
    'a button with no name, in a dialog',
    dialog(`${TWO}<button type="button" data-part="close"></button>`),
    ['close has no name for a screen reader', 'axe button-name at button[data-part="close"]'],
  ],
  [
    'a control inside another, in a dialog',
    dialog(`${TWO}<div role="button" tabindex="0" onkeydown="this.click()">Row ${PRESS}</div>`),
    ['Send is a control inside another control', 'axe nested-interactive at div[role="button"]'],
  ],
  [
    'a dialog that Tab stops at',
    dialog(TWO, { box: 'role="dialog" aria-modal="true" aria-label="Delete it?" tabindex="0"' }),
    [
      'Keep it is a control inside another control',
      'Delete is a control inside another control',
      'Delete it? cannot be reached with Tab',
    ],
  ],
  [
    'a dialog with no name',
    dialog(TWO, { box: 'role="dialog" aria-modal="true" tabindex="-1"' }),
    ['axe aria-dialog-name at div[role="dialog"]'],
  ],
];
const HONEST: [what: string, html: string][] = [
  ['an open dialog with a guard at each end', dialog(TWO)],
  [
    'an open alert with a guard at each end',
    dialog(TWO, { box: 'role="alertdialog" aria-modal="true" aria-label="Delete it?" tabindex="-1"' }),
  ],
  ['a button with a word', PRESS],
  [
    'a button with a hidden sign and a name',
    `<button type="button" aria-label="Send"><svg aria-hidden="true" width="16" height="16">${SQUARE}</svg></button>`,
  ],
  [
    'an svg inside what is hidden',
    `<p>Mail <span aria-hidden="true"><svg width="16" height="16">${SQUARE}</svg></span></p>`,
  ],
  [
    'an svg with a role and a name',
    `<p>From <svg role="img" aria-label="Mail" width="16" height="16">${SQUARE}</svg></p>`,
  ],
  ['a field with its label', '<label>Name <input type="text"></label>'],
  ['a button that is off', '<button type="button" disabled>Send</button>'],
  ['an image with an empty alt', '<p>Mail <img alt="" src="data:," width="9" height="9"></p>'],
];

/** The page stays and only the room is filled anew, as on the stage, so what listens on the page stays too. */
const plantFaults = async (page: Page, html: string): Promise<string[]> => {
  await page.setContent(
    '<!doctype html><html lang="en"><title>Plant</title><body style="background:#fff;color:#000"></body></html>',
  );
  const found = await a11yFaults(page, 'plant', ['one'], (on) =>
    on.evaluate((inside) => {
      document.body.innerHTML = `<div id="room">${inside}</div>`;
    }, html),
  );
  return found.map((fault) => fault.replace(/^plant\.one: /, '').replace(/ \(.*\)$/, ''));
};

for (const [what, html, faults] of [...PLANTS, ...DIALOGS])
  test(`finds ${what}`, async ({ page }) => {
    expect(await plantFaults(page, html)).toEqual(faults);
  });
for (const [what, html] of HONEST)
  test(`lets through ${what}`, async ({ page }) => {
    expect(await plantFaults(page, html)).toEqual([]);
  });
