// SHL-1: the first load is under 250 KB zipped, and shows Today in under 1.5 seconds on a mid-range laptop.
//
// Size: every file the page asks for until Today is there, as it comes over the line: page, scripts, styles, fonts and pictures.
// With FAKES=on without the files of the fakes, and with FAKES=off all of them. So nothing can hide among the fakes.
// Time: from the address to Today with its live window, with nothing kept from before. The spec names no number for "mid-range", so it's
// the slower computer that MOV-7 names, slowed 4 times (trace.ts): what the page waits for, and 4 times what it works. The line is that
// of this machine, since the rule names none. The middle one of 5 runs counts.
import { readdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { type App, atRest, expect, TODAY, test, WINDOW } from './app.ts';
import { buildApp, type Mode } from './serve.ts';
import { type Noted, SLOWER, traced, waitedBetween, workBetween } from './trace.ts';

const MOST_BYTES = 250_000;
const MOST_MS = 1500;
const RUNS = 5;
const TODAY_IS_THERE = ['main h1', WINDOW];

const isFake = (address: string): boolean => /^fakes/.test(new URL(address).pathname.split('/').at(-1) ?? '');
const filesIn = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);

type Loaded = { file: string; bytes: number };
const firstLoad = async (app: App, mode: Mode): Promise<Loaded[]> => {
  const waiting: Promise<Loaded>[] = [];
  const page = await app.open({
    mode,
    before: async (fresh) => {
      fresh.on('requestfinished', (request) => {
        if (!request.url().startsWith('http') || isFake(request.url())) return;
        const size = request.sizes().then((sizes) => sizes.responseBodySize);
        waiting.push(size.then((bytes) => ({ file: new URL(request.url()).pathname, bytes })));
      });
    },
  });
  if (mode === 'on') await atRest(page);
  else await page.waitForLoadState('networkidle');
  return Promise.all(waiting);
};
const expectSmall = (files: Loaded[]): void => {
  expect(
    files.some(({ file }) => file.endsWith('.js')),
    'a script was loaded',
  ).toBe(true);
  const sum = files.reduce((all, one) => all + one.bytes, 0);
  const list = files
    .sort((a, b) => b.bytes - a.bytes)
    .map(({ file, bytes }) => `${(bytes / 1000).toFixed(1)} KB ${file}`)
    .join('\n');
  expect(sum, `the first load, in bytes:\n${list}`).toBeLessThan(MOST_BYTES);
};

test('SHL-1: under 250 KB zipped, until Today is there', async ({ app }) => {
  expectSmall(await firstLoad(app, 'on'));
});

test('SHL-1: under 250 KB zipped, with the real pieces and none of the fakes', async ({ app }) => {
  expect(filesIn(await buildApp('off')).filter((name) => name.startsWith('fakes'))).toEqual([]);
  expectSmall(await firstLoad(app, 'off'));
});

declare global {
  interface Window {
    todayIsThere?: Promise<void>;
  }
}
const noteToday = (page: Page): Promise<unknown> =>
  page.addInitScript((what) => {
    performance.mark('w01:asked');
    window.todayIsThere = window.see.recordShown(what);
  }, TODAY_IS_THERE);
/** From the moment the browser was asked for the page. Its first note on the page's thread comes when the answer is there. */
const timeOf = (notes: Noted[]): number => {
  const shown = notes.find(({ name }) => name === 'w01:shown');
  const first = notes.findLast(({ name, ts }) => name === 'w01:asked' && ts < (shown?.ts ?? 0));
  const asked = notes.find(({ name, ts }) => name === 'navigationStart' && ts < (shown?.ts ?? 0));
  if (!shown || !first || !asked)
    throw new Error(`The record of the browser lacks a note: ${!shown} ${!first} ${!asked}`);
  return (first.ts - asked.ts) / 1000 + waitedBetween(first, shown) + workBetween(first, shown) * SLOWER;
};
test('SHL-1: shows Today in under 1.5 seconds on a slower computer', async ({ app }) => {
  const times: number[] = [];
  for (let run = 0; run < RUNS; run += 1) {
    const page = await app.open({ path: 'about:blank', before: noteToday });
    const notes = await traced(page, async () => {
      await page.goto(TODAY);
      await page.evaluate(() => window.todayIsThere);
    });
    times.push(timeOf(notes));
  }
  const middle = times.sort((a, b) => a - b)[Math.floor(RUNS / 2)];
  expect(middle, `ms until Today was there, in ${RUNS} runs: ${times.map(Math.round).join(', ')}`).toBeLessThan(
    MOST_MS,
  );
});
