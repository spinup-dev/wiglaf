// Opens the page of this folder, with a small React Native in place of the real one.
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import react from '@vitejs/plugin-react';
import { createServer, type Plugin, type ViteDevServer } from 'vite';

const HERE = import.meta.dirname;
export const ROOT = join(HERE, '../../../..');
const OURS = join(ROOT, 'tests/node_modules');

const SVG = JSON.stringify(join(HERE, 'phone/svg.tsx'));
/** The one thing that react-native-svg gives without a name. */
const svg: Plugin = {
  name: 'react-native-svg',
  enforce: 'pre',
  resolveId: (id) => (id === 'react-native-svg' ? '\0phone-svg.js' : undefined),
  load: (id) => (id === '\0phone-svg.js' ? `export * from ${SVG}; export { Svg as default } from ${SVG};` : undefined),
};

/** React comes from one place, and everything that asks for React Native gets the small one. */
const serve = async (): Promise<ViteDevServer> => {
  const server = await createServer({
    root: HERE,
    configFile: false,
    logLevel: 'error',
    cacheDir: join(ROOT, 'test-results/F24-harness', process.env.TEST_PARALLEL_INDEX ?? '0'),
    plugins: [svg, react()],
    resolve: {
      alias: [
        { find: /^react-native$/, replacement: join(HERE, 'phone/native.tsx') },
        { find: /^react$/, replacement: join(OURS, 'react') },
        { find: /^react\/(.*)$/, replacement: `${join(OURS, 'react')}/$1` },
        { find: /^react-dom\/(.*)$/, replacement: `${join(OURS, 'react-dom')}/$1` },
      ],
    },
    optimizeDeps: { exclude: ['@mingcute/react-native', 'react-native-svg'] },
    server: { port: 0, strictPort: false, fs: { allow: [ROOT] } },
  });
  return server.listen();
};

let server: Promise<ViteDevServer> | undefined;
/** A worker goes on with the next file, which then starts its own. */
export const close = async (): Promise<void> => {
  const last = server;
  server = undefined;
  await (await last)?.close();
};

export type Theme = 'dark' | 'light';
export type Phone = {
  theme?: Theme;
  /** Less motion is asked for. */
  still?: boolean;
  dir?: 'rtl';
  /** How many times bigger the letters are. */
  letters?: number;
  width?: number;
  slow?: number;
  /** 'column' puts one thing under the other, each as wide as the page. */
  room?: 'column';
};
export const open = async (page: Page, { width = 390, still, ...phone }: Phone = {}): Promise<void> => {
  server ??= serve();
  const address = (await server).resolvedUrls?.local[0];
  const asked = new URLSearchParams(Object.entries(phone).map(([name, value]) => [name, String(value)]));
  if (still) asked.set('still', '');
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${address}harness.html?${asked}`);
  await page.waitForFunction(() => 'phone' in window);
};

/** Shows a part. A prop that is 'call' is written down when it's called. With `hold` the page keeps what it's told. */
export const show = (page: Page, name: string, props: Record<string, unknown>, hold = false): Promise<void> =>
  page.evaluate(([n, p, h]) => window.phone.part(n, p, h), [name, props, hold] as const);
export const callsOf = (page: Page): Promise<unknown[][]> => page.evaluate(() => window.phone.calls);

/** What a screen reader is given about one box. */
export type Said = {
  accessible?: boolean;
  role?: string;
  label?: string;
  hint?: string;
  value?: { text?: string };
  state: Record<string, unknown>;
  hidden?: boolean;
  secret?: boolean;
  slop?: number | { top?: number; bottom?: number; left?: number; right?: number };
};
export const saidBy = async (box: Locator): Promise<Said> =>
  JSON.parse((await box.getAttribute('data-said')) ?? '{}') as Said;
export const named = (page: Page, name: string): Locator => page.locator(`[data-part="${name}"]`).first();

export type Place = { left: number; top: number; right: number; bottom: number; width: number; height: number };
export const placeOf = (box: Locator): Promise<Place> =>
  box.evaluate((el) => {
    const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
    return { left, top, right, bottom, width, height };
  });
