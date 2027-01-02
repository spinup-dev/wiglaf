// Button, Field, Segments, Switch, Check, Person and Face in the hands of a parent with state.
import { expect } from '@playwright/test';
import { test, told } from './page.ts';

test('typing in the middle holds while the parent draws again and again', async ({ page, open }) => {
  await open('typing');
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.pressSequentially('Mera', { delay: 15 });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('e', { delay: 15 });
  await page.waitForTimeout(100);
  await page.keyboard.type('!', { delay: 15 });
  await expect(name).toHaveValue('Mee!ra');
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription(/No ! at/);
  await page.getByRole('button', { name: 'Fill it' }).click();
  await expect(name).toHaveValue('Meera');
});

test('Hindi that an input method composes arrives whole', async ({ page, open }) => {
  await open('typing');
  await page.getByRole('textbox', { name: 'Name' }).focus();
  const client = await page.context().newCDPSession(page);
  for (const text of ['n', 'na', 'नम', 'नमस्त', 'नमस्ते']) {
    await client.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
    await page.waitForTimeout(50);
  }
  await client.send('Input.insertText', { text: 'नमस्ते' });
  await expect(page.locator('output')).toHaveText('नमस्ते');
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('नमस्ते');
});

test('a Field without a value from outside keeps its own, line breaks too', async ({ page, open }) => {
  await open('typing');
  const note = page.getByRole('textbox', { name: 'Note' });
  await note.fill('One\nTwo');
  await page.waitForTimeout(100);
  await expect(note).toHaveValue('One\nTwo');
  expect((await told(page)).at(-1)).toBe('One\nTwo');
});

for (const theme of ['dark', 'light'])
  test(`a Field that the browser fills in keeps its own ground, ${theme}`, async ({ page, open }) => {
    await open('typing');
    await page.evaluate((to) => document.documentElement.setAttribute('data-theme', to), theme);
    const name = page.getByRole('textbox', { name: 'Name' });
    const ground = () => name.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).boxShadow]);
    const [before] = await ground();
    const client = await page.context().newCDPSession(page);
    await client.send('DOM.enable');
    await client.send('CSS.enable');
    const { root } = await client.send('DOM.getDocument', { depth: -1 });
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input' });
    await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['autofill'] });
    expect(await name.evaluate((el) => el.matches(':autofill')), 'the browser filled it in').toBe(true);
    // Its own color, or an inner shadow over the browser's, which is the other way to do it.
    await expect.poll(async () => (await ground())[0] === before || (await ground())[1]?.includes('inset')).toBe(true);
  });

test('what is wrong is said, and the hint comes back when it is right', async ({ page, open }) => {
  await open('error');
  const budget = page.getByRole('textbox', { name: 'Budget' });
  await expect(budget).toHaveValue('1,40,000');
  await expect(budget).toHaveAccessibleDescription('In rupees');
  await budget.fill('0');
  await budget.blur();
  await expect(budget).toHaveAttribute('aria-invalid', 'true');
  await expect(budget).toHaveAccessibleDescription('It has to be more than 0');
  await expect(page.getByRole('alert')).toHaveText('It has to be more than 0');
  await budget.fill('1,40,000.50');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(budget).toHaveAccessibleDescription('In rupees');
  await expect(page.locator('output')).toHaveText('1,40,000.50');
});

test('a Field shows that it has the keyboard inside a box that cuts', async ({ page, open }) => {
  await open('error');
  const budget = page.getByRole('textbox', { name: 'Budget' });
  const line = () => budget.evaluate((el) => getComputedStyle(el).borderTopColor);
  const before = await line();
  await budget.focus();
  await expect.poll(line).not.toBe(before);
  await expect(budget).toHaveCSS('box-shadow', 'none');
});

test('a secret that is typed or pasted never shows in the page', async ({ page, open }) => {
  await open('secret');
  const key = page.getByLabel('The key');
  await expect(key).toHaveAttribute('type', 'password');
  await key.pressSequentially('sk-marked-');
  await page.keyboard.insertText('secret');
  await expect(key).toHaveValue('sk-marked-secret');
  await expect(page.locator('body')).not.toContainText('marked');
});

test('a double press sends once, and a press while it works does nothing', async ({ page, open }) => {
  await open('send');
  const send = page.getByRole('button', { name: 'Send to 3 people' });
  const width = (await send.boundingBox())?.width;
  await send.dblclick();
  await expect(send).toHaveAttribute('aria-busy', 'true');
  await send.press('Enter');
  await send.press('Space');
  expect(await told(page)).toEqual(['sent']);
  expect((await send.boundingBox())?.width).toBe(width);
  await expect(send).toBeFocused();
});

test('news in the middle of a press, and a Button that goes away while it works', async ({ page, open }) => {
  await open('send');
  const send = page.getByRole('button', { name: 'Send to 3 people' });
  await send.hover();
  await page.mouse.down();
  await page.evaluate(() => document.getElementById('done')?.click());
  await page.mouse.up();
  expect(await told(page), 'it was done before the press ended').toEqual([]);
  await page.evaluate(() => document.getElementById('ready')?.click());
  await send.click();
  await page.evaluate(() => document.getElementById('gone')?.click());
  await page.evaluate(() => document.getElementById('gone')?.click());
  await expect(send).toHaveAttribute('aria-busy', 'true');
  expect(await told(page)).toEqual(['sent']);
});

test('a Segments bar that gets other views marks the chosen one', async ({ page, open }) => {
  await open('two-pages');
  await page.locator('#next').click();
  await page.waitForTimeout(500);
  const chosen = await page.getByRole('tab', { selected: true }).boundingBox();
  const mark = await page.locator('[data-move=mark]').boundingBox();
  expect({ x: mark?.x, width: mark?.width }).toEqual({ x: chosen?.x, width: chosen?.width });
});

test('a screen reader hears what was chosen', async ({ page, open }) => {
  await open('choices');
  await page.getByRole('tab', { name: 'Documents' }).click();
  await expect(page.getByRole('tablist', { name: 'Kinds of files' }).getByRole('tab', { selected: true })).toHaveText(
    'Documents',
  );
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Sheets', selected: true })).toBeFocused();
  const ask = page.getByRole('switch', { name: 'Ask before sending' });
  await expect(ask).not.toBeChecked();
  await ask.press('Space');
  await expect(ask).toBeChecked();
  await page.locator('#words').click();
  await expect(page.getByRole('checkbox', { name: 'Send the number along' })).toBeChecked();
  await page.getByRole('button', { name: 'Only mine' }).click();
  await expect(page.getByRole('button', { name: 'Only mine', pressed: true })).toBeVisible();
});

for (const direction of ['ltr', 'rtl'] as const) {
  test(`the mark of Segments lies on the chosen one, ${direction}`, async ({ page, open }) => {
    await open('choices', direction);
    await page.getByRole('tab', { name: 'Sheets' }).click();
    await page.waitForTimeout(500);
    const chosen = await page.getByRole('tab', { selected: true }).boundingBox();
    expect((await page.locator('[data-move=mark]').boundingBox())?.x).toBeCloseTo(chosen?.x ?? 0, 0);
  });

  test(`the dot of a Switch stays in it, ${direction}`, async ({ page, open }) => {
    await open('choices', direction);
    await page.getByRole('switch').click();
    await page.waitForTimeout(500);
    const box = await page.getByRole('switch').boundingBox();
    const dot = await page.locator('[data-move=switch-dot]').boundingBox();
    if (!box || !dot) throw new Error('no switch');
    expect(dot.x, 'the start of the dot').toBeGreaterThanOrEqual(box.x);
    expect(dot.x + dot.width, 'the end of the dot').toBeLessThanOrEqual(box.x + box.width);
  });
}

test('a person or a company whose picture is gone still has its letter', async ({ page, open }) => {
  await open('pictures');
  await page.waitForTimeout(300);
  const broken = await page
    .locator('#who img')
    .evaluateAll((all) =>
      all.filter((img) => (img as HTMLImageElement).naturalWidth === 0).map((img) => img.outerHTML),
    );
  expect(broken, 'the broken sign of the browser').toEqual([]);
});

test('an app and a picture that are gone say so, and a new address starts again', async ({ page, open }) => {
  await open('pictures');
  await expect(page.getByText('It didn’t open')).toBeVisible();
  const sign = page.getByRole('img', { name: 'Nobody' });
  await expect.poll(() => sign.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.locator('#again').click();
  await expect(page.getByText('It didn’t open')).toHaveCount(0);
  await expect(page.locator('img[alt="The hall"]')).toHaveCSS('opacity', '1');
});

test('a figure at work stands still when nobody sees it, and so does the ring of a Button', async ({ page, open }) => {
  await open('seen');
  const running = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((one) => one.playState === 'running')
        .map((one) => ((one.effect as KeyframeEffect).target as Element).getAttribute('data-move')),
    );
  await expect.poll(async () => (await running()).sort()).toEqual(['eyes', 'eyes', 'open', 'ring']);
  await page.evaluate(() => window.scrollTo(0, 3000));
  await page.waitForTimeout(200);
  expect(await running()).toEqual([]);
});

test('Hindi fits in 320 px', async ({ page, open }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open('long');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const cut = await page
    .locator('button, input')
    .evaluateAll((all) => all.filter((el) => el.scrollHeight > el.clientHeight).map((el) => el.outerHTML));
  expect(cut).toEqual([]);
});
