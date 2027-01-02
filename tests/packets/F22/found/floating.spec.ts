// Menu, Picker and Tip in a real page: how they open and close, where the keyboard goes, and what lies around them.
import { expect, type Locator, type Page } from '@playwright/test';
import { focused, test, told } from './page.ts';

const list = (page: Page) => page.getByRole('listbox');
const openMakers = async (page: Page) => {
  await page.getByRole('button', { name: /Who it’s from/ }).click();
  await expect(list(page)).toBeVisible();
  // Its movement is over, so its box is the real one.
  await page.waitForTimeout(300);
};
/** The lines that a pointer can't reach at their middle: cut off, covered, or beside the window. */
const unreachable = (lines: Locator): Promise<string[]> =>
  lines.evaluateAll((all) =>
    all
      .filter((line) => {
        const box = line.getBoundingClientRect();
        const there = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return !line.contains(there);
      })
      .map((line) => line.textContent ?? ''),
  );

test('Picker by keyboard: opens, walks, picks, and the keyboard goes back', async ({ page, open }) => {
  await open('picker');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('OpenRouter');
  await page.keyboard.press('ArrowUp');
  expect(await focused(page)).toBe('Mistral');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('Anthropic');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(list(page)).toHaveCount(0);
  expect(await focused(page)).toBe('Who it’s from Mistral');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(list(page)).toHaveCount(0);
  expect(await focused(page)).toBe('Who it’s from Mistral');
});

test('Picker closes when the keyboard leaves it, and keeps what was picked', async ({ page, open }) => {
  await open('picker');
  await openMakers(page);
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await expect(list(page)).toHaveCount(0);
  expect(await focused(page)).toBe('Beside');
});

test('Picker closes by a press beside it, on a button or on nothing', async ({ page, open }) => {
  await open('picker');
  for (const beside of ['#beside', '#words']) {
    await openMakers(page);
    await page.locator(beside).click();
    await expect(list(page), beside).toHaveCount(0);
  }
  await openMakers(page);
  await page.getByRole('button', { name: /Who it’s from/ }).click();
  await expect(list(page), 'its own button').toHaveCount(0);
});

test('Picker closes by a press beside it when its button never had the keyboard, as in Safari', async ({
  page,
  open,
}) => {
  await open('picker-no-focus');
  await openMakers(page);
  await page.locator('#words').click();
  await expect(list(page)).toHaveCount(0);
});

test('only one of two Pickers is open', async ({ page, open }) => {
  await open('two-pickers');
  // By keyboard, because the first list lies over the second button.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(list(page)).toHaveCount(1);
  await expect(list(page)).toHaveAttribute('aria-labelledby', /label/);
  expect(await focused(page)).toBe('OpenRouter');
});

for (const around of ['dialog', 'sheet'])
  test(`Esc closes only the Picker, and the next one the ${around} around it`, async ({ page, open }) => {
    await open(`key-${around}`);
    await openMakers(page);
    await page.keyboard.press('Escape');
    await expect(list(page)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await focused(page)).toBe('Who it’s from OpenRouter');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await told(page)).toEqual([`${around} closed`]);
  });

for (const around of ['dialog', 'sheet'])
  test(`each line of a Picker in a ${around} can be pressed`, async ({ page, open }) => {
    await open(`key-${around}`);
    await page.waitForTimeout(400);
    await openMakers(page);
    expect(await unreachable(page.getByRole('option'))).toEqual([]);
  });

test('a Picker at the end of a box that scrolls can be reached by wheel and by key', async ({ page, open }) => {
  await open('picker-scroll');
  await openMakers(page);
  await page.keyboard.press('End');
  await expect(page.getByRole('option', { name: 'Mistral' })).toBeInViewport();
  await page.keyboard.press('Home');
  await page.locator('#scroller').hover();
  await page.mouse.wheel(0, 600);
  await expect(page.getByRole('option', { name: 'Mistral' })).toBeInViewport();
});

for (const name of ['menu', 'menu-mounted'])
  test(`${name}: "..." opens it and closes it, and a choice counts once`, async ({ page, open }) => {
    await open(name);
    const dots = page.getByRole('button', { name: 'More' });
    await dots.click();
    await expect(page.getByRole('menu')).toBeVisible();
    await dots.click();
    await expect(page.getByRole('menu')).toHaveCount(0);
    await dots.click();
    await page.getByRole('menuitem', { name: 'Share' }).dblclick();
    await expect(page.getByRole('menu')).toHaveCount(0);
    expect(await told(page)).toEqual(['share']);
  });

for (const name of ['menu', 'menu-mounted'])
  test(`${name}: after a choice by key the keyboard is back on "..."`, async ({ page, open }) => {
    await open(name);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    if ((await focused(page)) === 'More') await page.keyboard.press('Tab');
    expect(await focused(page)).toBe('Copy the link');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu')).toHaveCount(0);
    expect(await focused(page)).toBe('More');
    expect(await told(page)).toEqual(['copy']);
  });

test('a second Menu closes the first', async ({ page, open }) => {
  await open('menu');
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: 'Second' }).click();
  await expect(page.getByRole('menu')).toHaveCount(1);
  await expect(page.getByRole('menu')).toHaveAccessibleName('Second menu');
});

test('a Menu that opens again shows no line as picked', async ({ page, open }) => {
  await open('menu');
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.getByRole('button', { name: 'More' }).click();
  await page.waitForTimeout(300);
  await expect(page.getByRole('menu').locator('> span[aria-hidden]')).toHaveCSS('opacity', '0');
});

test('Delete in a Menu asks with the safe button first, and then gives the keyboard back to "..."', async ({
  page,
  open,
}) => {
  await open('delete');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(400);
  expect(await focused(page)).toBe('Keep it');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(100);
  expect(await focused(page)).toBe('More');
});

for (const width of [320, 1440])
  test(`a Tip at the end of a page's head stays in a window of ${width}`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 800 });
    await open('tip-edge');
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await sideways(), 'the page goes sideways, and no hint shows').toBe(0);
    await page.getByRole('button', { name: /Share/ }).hover();
    await page.waitForTimeout(700);
    const box = await page.getByRole('tooltip', { name: /Share/ }).boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0), 'the end of the hint').toBeLessThanOrEqual(width);
  });

test('a Tip comes for the keyboard and goes by Esc', async ({ page, open }) => {
  await open('tip-edge');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tooltip')).toHaveText('Search everywhere');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('with a finger no hint comes, a choice counts once, and a press beside closes', async ({ browser, address }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
  const page = await context.newPage();
  await page.goto(address);
  await page.evaluate(() => window.mountCase('tip-edge'));
  await page.getByRole('button', { name: /Share/ }).tap();
  await page.waitForTimeout(700);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.evaluate(() => window.mountCase('menu'));
  await page.getByRole('button', { name: 'More' }).tap();
  await page.getByRole('menuitem', { name: 'Share' }).tap();
  await expect(page.getByRole('menu')).toHaveCount(0);
  expect(await told(page)).toEqual(['share']);
  await page.getByRole('button', { name: 'More' }).tap();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.touchscreen.tap(20, 700);
  await expect(page.getByRole('menu')).toHaveCount(0);
  await context.close();
});
