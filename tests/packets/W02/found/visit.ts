// Puts the pages of pages.tsx into the page of ../page.ts: the same address, the same server behind it, and the same clock that stands still.
import type { Page } from '@playwright/test';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import { doorAt } from '../built.ts';
import type { Desk } from '../page.ts';
import { SECOND } from '../people.ts';

let code: Promise<string> | undefined;
const bundle = async (): Promise<string> => {
  const made = await build({
    root: import.meta.dirname,
    configFile: false,
    logLevel: 'error',
    plugins: [react()],
    define: { 'process.env.NODE_ENV': '"development"' },
    resolve: {
      alias: [
        { find: 'virtual:client/web', replacement: doorAt('web/index.ts') },
        { find: 'virtual:client', replacement: doorAt('index.ts') },
      ],
      dedupe: ['react', 'react-dom'],
    },
    build: { write: false, minify: false, lib: { entry: 'pages.tsx', name: 'visit_page', formats: ['iife'] } },
  });
  const [first] = Array.isArray(made) ? made : [made];
  if (!first || !('output' in first)) throw new Error('Vite gave no bundle');
  return first.output[0].code;
};

/** A tab with one of the pages of pages.tsx in place of the one of harness.tsx. */
export const visitOf = async (desk: Desk, name: string): Promise<Page> => {
  const page = await desk.tab();
  await page.evaluate(() => window.harness.close());
  code ??= bundle();
  await page.addScriptTag({ content: await code });
  await page.evaluate((which) => window.visit.open(which), name);
  await desk.until('the line is up', async () => (await page.evaluate(() => window.visit.here()?.line)) === 'online');
  await desk.pass(SECOND);
  return page;
};
