// What a screen reader gets from each phone part: a name, what it is, how it stands, and what belongs to it (A11-2, A11-5).
import { expect, test } from '@playwright/test';
import { close, named, open, type Said, saidBy, show } from './open.ts';

test.afterAll(close);

const WHEN = [
  { id: 'daily', label: 'Every day at 7:30 AM' },
  { id: 'off', label: 'Off' },
];

test('a Picker says what is picked, not only its name', async ({ page }) => {
  await open(page);
  await show(page, 'Picker', { label: 'When', items: WHEN, value: 'daily' });
  const said = await saidBy(named(page, 'picker'));
  expect(said).toMatchObject({ accessible: true, role: 'button' });
  expect(`${said.label ?? ''} ${said.value?.text ?? ''}`).toContain('Every day at 7:30 AM');
});

test('a Field says its hint and what is wrong, also to whoever comes back to it', async ({ page }) => {
  await open(page, { still: true });
  const heardAt = async (props: Record<string, unknown>): Promise<string> => {
    await show(page, 'Field', { label: 'Your email', value: 'meera@lantern', ...props });
    const { label, hint, value } = await saidBy(page.locator('.input'));
    return [label, hint, value?.text].join(' ');
  };
  expect.soft(await heardAt({ hint: 'We write only about sign-ins' })).toContain('We write only about sign-ins');
  expect(await heardAt({ error: 'The part after the @ isn’t complete' })).toContain('isn’t complete');
});

/** Our own forms hand over an empty error while nothing is wrong, as moves/drawn.tsx does. */
test('a Field keeps its hint while its error is empty', async ({ page }) => {
  await open(page);
  await show(page, 'Field', { label: 'Your email', value: '', hint: 'We write only about sign-ins', error: '' });
  await expect(page.getByText('We write only about sign-ins')).toBeVisible();
});

/** On an iPhone a box with a name but without `accessible` is passed over: RCTViewComponentView gives its
 *  isAccessibilityElement straight from that prop. What's left is the letter inside, or nothing. */
test('a picture, a person, a company, a helper and an app are there for VoiceOver', async ({ page }) => {
  await open(page);
  const silent: string[] = [];
  const look = async (name: string, part: string, props: Record<string, unknown>) => {
    await show(page, name, props);
    const said = await saidBy(named(page, part));
    if (said.label && !said.accessible) silent.push(name);
  };
  await look('Person', 'person', { name: 'Meera' });
  await look('Company', 'company', { name: 'Lantern Events' });
  await look('AppIcon', 'app', { label: 'Gmail' });
  await look('Picture', 'picture', { source: 'data:,', alt: 'The hall at night' });
  await look('Face', 'face', { helper: 'web' });
  await look('Cursor', 'cursor', { name: 'Scout', state: 'resting' });
  expect(silent).toEqual([]);
});

/** I18-1: every word comes from the word files. 'web' and 'numbers' are names in our code, and the helpers are Scout and Ledger. */
test('a Face is never read out by the name it has in our code', async ({ page }) => {
  await open(page);
  await show(page, 'Face', { helper: 'numbers' });
  expect((await saidBy(named(page, 'face'))).label).not.toBe('numbers');
});

test('held: every control says what it is and how it stands', async ({ page }) => {
  await open(page);
  const heard = async (part: string, name: string, props: Record<string, unknown>): Promise<Said> => {
    await show(page, name, props);
    return saidBy(named(page, part));
  };
  const button = await heard('button', 'Button', { label: 'Share', icon: 'share', isIconOnly: true, state: 'working' });
  expect(button).toMatchObject({ accessible: true, role: 'button', label: 'Share', state: { busy: true } });
  const off = await heard('button', 'Button', { label: 'Edit', isDisabled: true });
  expect(off).toMatchObject({ state: { disabled: true } });
  const chip = await heard('chip', 'Chip', { label: 'Vegetarian', isChosen: true, onPress: 'call' });
  expect(chip).toMatchObject({ role: 'button', label: 'Vegetarian', state: { selected: true } });
  const on = await heard('switch', 'Switch', { label: 'Notify', value: true });
  expect(on).toMatchObject({ role: 'switch', label: 'Notify', state: { checked: true } });
  const check = await heard('check', 'Check', { label: 'Pay the florist', value: false, isDisabled: true });
  expect(check).toMatchObject({ role: 'checkbox', state: { checked: false, disabled: true } });
  const open_ = await heard('picker', 'Picker', { label: 'When', items: WHEN, value: 'off', isOpen: true });
  expect(open_).toMatchObject({ role: 'button', state: { expanded: true } });
});

test('held: a secret stays secret, on the screen and for a screen reader', async ({ page }) => {
  await open(page);
  await show(page, 'Field', { label: 'Key', kind: 'secret', value: 'sk-lantern-1234' });
  const said = await saidBy(page.locator('.input'));
  expect(said.secret).toBe(true);
  expect(JSON.stringify(said)).not.toContain('sk-lantern');
  expect(await page.locator('#room').innerText()).not.toContain('sk-lantern');
});
