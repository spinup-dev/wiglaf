// Pressing, ticking, choosing and typing, with a finger and with a keyboard.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { callsOf, close, named, open, placeOf, saidBy, show } from './open.ts';

test.afterAll(close);

const VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'board', label: 'Board' },
];
const WHEN = [
  { id: 'daily', label: 'Every day' },
  { id: 'off', label: 'Off' },
];
const MENU = [
  { label: 'Rename', icon: 'pencil' },
  { label: 'Delete', icon: 'trash', bad: true },
];

/** How big a thing is for a finger: itself, and the room around it that it also listens to. */
const reachOf = async (box: Locator): Promise<[number, number]> => {
  const { width, height } = await placeOf(box);
  const { slop = 0 } = await saidBy(box);
  const on = typeof slop === 'number' ? { top: slop, bottom: slop, left: slop, right: slop } : slop;
  return [width + (on.left ?? 0) + (on.right ?? 0), height + (on.top ?? 0) + (on.bottom ?? 0)];
};
/** MOB-5, and SPEC.md 14.2: 44 by 44 is the least for anything that's pressed, also when the sign in it is smaller. */
const PRESSED: [string, string, Record<string, unknown>][] = [
  ['Button', '[data-press]', { label: 'More', icon: 'ellipsis', isIconOnly: true, kind: 'bare' }],
  ['Chip', '[data-press]', { label: 'Vegetarian', onPress: 'call' }],
  ['Switch', '[data-press]', { label: 'Notify', value: true }],
  ['Check', '[data-press]', { label: 'Pay the florist', value: false }],
  ['Segments', '[data-press]', { items: VIEWS, value: 'list' }],
  ['Picker', '[data-press]', { label: 'When', items: WHEN, value: 'off', isOpen: true }],
  ['Menu', '[data-press]', { label: 'More', items: MENU }],
];
for (const [name, press, props] of PRESSED)
  test(`${name} can be hit with a finger: 44 by 44`, async ({ page }) => {
    await open(page);
    await show(page, name, props);
    for (const box of await page.locator(press).all()) {
      const [width, height] = await reachOf(box);
      expect.soft(width).toBeGreaterThanOrEqual(44);
      expect.soft(height).toBeGreaterThanOrEqual(44);
    }
  });

test('a press anywhere in the box of a Field starts typing', async ({ page }) => {
  await open(page);
  await show(page, 'Field', { label: 'Your email', value: '' });
  const box = await placeOf(named(page, 'field'));
  await page.mouse.click(box.left + 40, box.top + 5);
  await expect(page.locator('.input')).toBeFocused();
});

test('a press outside an open Menu closes it', async ({ page }) => {
  await open(page);
  await show(page, 'Menu', { label: 'More', items: MENU, isOpen: true, onClose: 'call' });
  await page.mouse.click(370, 820);
  expect((await callsOf(page)).map(([name]) => name)).toContain('onClose');
});

test('a closed Menu is not there for the keyboard', async ({ page }) => {
  await open(page, { still: true });
  await show(page, 'Menu', { label: 'More', items: MENU, isOpen: false, onClose: 'call' });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  expect(await callsOf(page)).toEqual([]);
});

/** Each of these is drawn with a ring in design/parts/phone. */
const FOCUSED: [string, Record<string, unknown>][] = [
  ['Button', { label: 'Edit' }],
  ['Chip', { label: 'Vegetarian', onPress: 'call' }],
  ['Segments', { items: VIEWS, value: 'list' }],
  ['Picker', { label: 'When', items: WHEN, value: 'off' }],
  ['Switch', { label: 'Notify', value: true }],
  ['Check', { label: 'Pay the florist', value: false }],
];
const picture = (page: Page): Promise<string> =>
  page.screenshot({ clip: { x: 0, y: 0, width: 390, height: 300 } }).then((png) => png.toString('base64'));
for (const [name, props] of FOCUSED)
  test(`${name} shows a ring while the keyboard is on it, and only then`, async ({ page }) => {
    await open(page, { still: true });
    await show(page, name, props);
    const before = await picture(page);
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-press]').first()).toBeFocused();
    await page.waitForTimeout(100);
    expect.soft(await picture(page)).not.toBe(before);
    await page.locator('[data-press]').first().blur();
    await page.waitForTimeout(100);
    expect(await picture(page)).toBe(before);
  });

test('a Field keeps what is typed when the page does not hold its words', async ({ page }) => {
  await open(page);
  await show(page, 'Field', { label: 'What should it do?' });
  await page.locator('.input').click();
  await page.keyboard.type('Water the plants');
  await expect(page.locator('.input')).toHaveValue('Water the plants');
});

test('held: a Field that the page holds keeps its words when it is drawn again with an error', async ({ page }) => {
  await open(page, { still: true });
  await show(page, 'Field', { label: 'Your email', value: '', onChange: 'call' }, true);
  await page.locator('.input').click();
  await page.keyboard.type('meera@lantern');
  await show(page, 'Field', { label: 'Your email', value: 'meera@lantern', error: 'Not complete', onChange: 'call' });
  await expect(page.locator('.input')).toHaveValue('meera@lantern');
  await expect(page.locator('.input')).toBeFocused();
});

const QUIET: [string, Record<string, unknown>][] = [
  ['Button', { label: 'Edit', isDisabled: true, onPress: 'call' }],
  ['Button', { label: 'Edit', state: 'working', onPress: 'call' }],
  ['Button', { label: 'Edit', state: 'done', onPress: 'call' }],
  ['Chip', { label: 'Vegetarian', isDisabled: true, onPress: 'call' }],
  ['Segments', { items: VIEWS, value: 'list', isDisabled: true, onChange: 'call' }],
  ['Switch', { label: 'Notify', value: true, isDisabled: true, onChange: 'call' }],
  ['Check', { label: 'Task', value: true, isDisabled: true, onChange: 'call' }],
  ['Picker', { label: 'When', items: WHEN, value: 'off', isDisabled: true, onOpenChange: 'call' }],
];
test('held: what is disabled or busy does nothing, by finger and by keyboard', async ({ page }) => {
  for (const [name, props] of QUIET) {
    await open(page);
    await show(page, name, props);
    const last = page.locator('[data-press]').last();
    await last.click({ force: true });
    await last.dblclick({ force: true });
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    expect(await callsOf(page), `${name} ${JSON.stringify(props)}`).toEqual([]);
  }
});

test('held: each press of a Switch, a Check, a view and a line counts once', async ({ page }) => {
  await open(page);
  await show(page, 'Switch', { label: 'Notify', value: false, onChange: 'call' }, true);
  await page.locator('[data-press]').dblclick();
  await show(page, 'Check', { label: 'Task', value: false, onChange: 'call' });
  await page.locator('[data-press]').click();
  await show(page, 'Segments', { items: VIEWS, value: 'list', onChange: 'call' });
  await page.getByText('Board').click();
  await show(page, 'Picker', { label: 'When', items: WHEN, value: 'off', isOpen: true, onChange: 'call' });
  await page.getByText('Every day').click();
  await show(page, 'Menu', { label: 'More', items: MENU, onClose: 'call' });
  await page.getByText('Delete').click();
  const told = [
    'onChange',
    true,
    'onChange',
    false,
    'onChange',
    true,
    'onChange',
    'board',
    'onChange',
    'daily',
    'onClose',
  ];
  expect((await callsOf(page)).flat()).toEqual(told);
});
