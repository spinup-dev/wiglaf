// Opens the harness, and keeps every warning that React or the browser writes meanwhile.
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createServer } from 'vite';

const HERE = import.meta.dirname;
type Open = (name: string) => Promise<void>;

/** What the page says when a picture isn't there. That's the case, and no warning. */
const EXPECTED = /Failed to load resource|React DevTools/;

export const test = base.extend<{ open: Open }, { address: string }>({
  address: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads from the pattern what a fixture needs
    async ({}, use) => {
      // A store of its own, so two workers never write into the same one.
      const cacheDir = await realpath(await mkdtemp(join(tmpdir(), 'f22-look-')));
      const server = await createServer({
        root: HERE,
        cacheDir,
        configFile: false,
        logLevel: 'error',
        plugins: [react(), tailwind()],
        server: { port: 0, strictPort: false, hmr: false, fs: { allow: [join(HERE, '../../../..'), cacheDir] } },
      });
      await server.listen();
      await use(`${server.resolvedUrls?.local[0]}harness.html`);
      await server.close();
      await rm(cacheDir, { recursive: true, force: true });
    },
    { scope: 'worker' },
  ],
  open: async ({ page, address }, use) => {
    const warnings: string[] = [];
    page.on('console', (said) => {
      if (['error', 'warning'].includes(said.type()) && !EXPECTED.test(said.text())) warnings.push(said.text());
    });
    page.on('pageerror', (error) => warnings.push(String(error)));
    await use(async (name) => {
      await page.goto(address);
      await page.waitForFunction(() => 'mountCase' in window);
      await page.evaluate((one) => window.mountCase(one), name);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(60);
    });
    expect(warnings, 'warnings in the console').toEqual([]);
  },
});

/** What a screen reader calls the thing that has the keyboard. */
export const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return 'nothing';
    const named = el.getAttribute('aria-labelledby')?.split(' ') ?? [];
    const words = named.map((id) => document.getElementById(id)?.textContent).join(' ');
    return (el.getAttribute('aria-label') || words || el.textContent || '').trim();
  });
export const told = (page: Page): Promise<string[]> => page.evaluate(() => window.told);
