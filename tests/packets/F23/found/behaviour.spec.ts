// Browser checks for the parts of surfaces that only exist once React runs: focus, timers and
// gestures. The harness mounts the real components in a tiny Vite page with the real tokens CSS.

import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

const HERE = import.meta.dirname;
const ROOT = join(HERE, '../../../..');
let server: ViteDevServer;
let url: string;

test.beforeAll(async () => {
  server = await createServer({
    root: HERE,
    configFile: false,
    logLevel: 'error',
    plugins: [react(), tailwind()],
    server: { port: 0, strictPort: false, fs: { allow: [ROOT] } },
  });
  await server.listen();
  const local = server.resolvedUrls?.local[0];
  if (!local) throw new Error('harness server did not start');
  url = `${local}harness.html`;
});

test.afterAll(async () => {
  await server?.close();
});

const open = async (page: import('@playwright/test').Page, name: string) => {
  await page.goto(url);
  await page.evaluate((caseName) => window.mountCase(caseName), name);
  await page.waitForTimeout(50);
};

test('the safe button gets the keyboard even when another button stands first', async ({ page }) => {
  await open(page, 'safe-focus');
  await expect(page.locator('[data-part="dialog"]')).toBeVisible();
  const focused = await page.evaluate(() => document.activeElement?.textContent?.trim());
  expect(focused).toBe('Keep it');
});

test('Tab and Shift+Tab stay inside an open Dialog', async ({ page }) => {
  await open(page, 'dialog-trap');
  await expect(page.locator('[data-part="dialog"]')).toBeVisible();
  const inside = () => page.evaluate(() => Boolean(document.activeElement?.closest('[data-part="dialog"]')));
  expect(await inside()).toBe(true);
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press('Tab');
    expect(await inside(), `Tab ${i + 1}`).toBe(true);
  }
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press('Shift+Tab');
    expect(await inside(), `Shift+Tab ${i + 1}`).toBe(true);
  }
});

test('Tab stays inside an open Sheet marked aria-modal', async ({ page }) => {
  await open(page, 'sheet-trap');
  await expect(page.locator('[data-part="sheet"]')).toBeVisible();
  await page.locator('[data-part="sheet"] button').focus();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[data-part="sheet"]')))).toBe(true);
  await page.keyboard.press('Shift+Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[data-part="sheet"]')))).toBe(true);
});

test('a hovered Toast pauses its timer and resumes the time that was left', async ({ page }) => {
  await page.clock.install();
  await open(page, 'toast-timer');
  await expect(page.locator('[data-part="toast"]')).toBeVisible();
  await page.clock.fastForward(3000);
  expect(await page.locator('[data-part="toast"]').count()).toBe(1);
  await page.locator('[data-part="toast"]').hover();
  await page.waitForTimeout(50);
  await page.clock.fastForward(10_000);
  expect(await page.locator('[data-part="toast"]').count()).toBe(1);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(50);
  await page.clock.fastForward(2100);
  expect(await page.locator('[data-part="toast"]').count(), 'gone 2.1 s after leaving the pointer').toBe(0);
});

test('a Toast swiped down follows the finger', async ({ page }) => {
  await open(page, 'toast-swipe');
  const toast = page.locator('[data-part="toast"]');
  await expect(toast).toBeVisible();
  await page.waitForTimeout(400);
  const before = await toast.boundingBox();
  if (!before) throw new Error('toast has no box');
  const x = before.x + before.width / 2;
  const y = before.y + before.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 30, { steps: 6 });
  const during = await toast.boundingBox();
  await page.mouse.up();
  expect((during?.y ?? 0) - before.y).toBeGreaterThan(15);
});

test('a long Toast message is not clipped', async ({ page }) => {
  await open(page, 'toast-long');
  const toast = page.locator('[data-part="toast"]');
  await expect(toast).toBeVisible();
  const fits = await toast.evaluate((root) => {
    const rect = root.getBoundingClientRect();
    const text = root.querySelector('span.text-ui') as HTMLElement | null;
    if (!text) return false;
    const textRect = text.getBoundingClientRect();
    return text.scrollHeight <= root.clientHeight + 0.5 && textRect.bottom <= rect.bottom + 0.5;
  });
  expect(fits).toBe(true);
});

test('a long Sheet title does not overlap the content below', async ({ page }) => {
  await open(page, 'sheet-long');
  const sheet = page.locator('[data-part="sheet"]');
  await expect(sheet).toBeVisible();
  const overlap = await sheet.evaluate((root) => {
    const heading = root.querySelector('h2') as HTMLElement;
    const content = root.querySelector('[data-content]') as HTMLElement;
    return heading.getBoundingClientRect().bottom - content.getBoundingClientRect().top;
  });
  expect(overlap).toBeLessThanOrEqual(0.5);
});

test('Panel with both href and onPress calls onPress when pressed', async ({ page }) => {
  await open(page, 'panel-href');
  await page.evaluate(() => document.addEventListener('click', (event) => event.preventDefault(), true));
  await page.locator('[data-part="panel"]').click();
  await expect(page.locator('[data-count]')).toHaveAttribute('data-count', '1');
});
