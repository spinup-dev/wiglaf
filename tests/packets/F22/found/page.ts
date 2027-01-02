// Builds the harness once for each worker, opens it, and keeps every warning that React or the browser writes meanwhile.
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build, type InlineConfig, preview } from 'vite';

type Open = (name: string, direction?: 'ltr' | 'rtl') => Promise<void>;

/** What the page says when a picture isn't there. That's the case, and no warning. */
const EXPECTED = /Failed to load resource|React DevTools/;

const configOf = (outDir: string): InlineConfig => ({
  root: import.meta.dirname,
  configFile: false,
  logLevel: 'error',
  plugins: [react(), tailwind()],
  // React only warns in development.
  define: { 'process.env.NODE_ENV': '"development"' },
  build: { outDir, minify: false, chunkSizeWarningLimit: 9000, rollupOptions: { input: 'harness.html' } },
  preview: { port: 0 },
});

export const test = base.extend<{ open: Open }, { address: string }>({
  address: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads from the pattern what a fixture needs
    async ({}, use) => {
      const config = configOf(await realpath(await mkdtemp(join(tmpdir(), 'f22-look-'))));
      await build(config);
      const server = await preview(config);
      await use(`${server.resolvedUrls?.local[0]}harness.html`);
      await server.close();
      await rm(config.build?.outDir ?? '', { recursive: true });
    },
    { scope: 'worker', timeout: 120_000 },
  ],
  open: async ({ page, address }, use) => {
    const warnings: string[] = [];
    page.on('console', (said) => {
      if (['error', 'warning'].includes(said.type()) && !EXPECTED.test(said.text())) warnings.push(said.text());
    });
    page.on('pageerror', (error) => warnings.push(String(error)));
    await use(async (name, direction = 'ltr') => {
      await page.goto(address);
      await page.evaluate((dir) => document.documentElement.setAttribute('dir', dir), direction);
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
