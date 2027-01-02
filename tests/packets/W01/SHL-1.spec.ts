// SHL-1: the first load is under 250 KB zipped, and shows Today in under 1.5 seconds on a mid-range laptop.
//
// Size: every file the page asks for until Today is there, as it comes over the line: page, scripts, styles, fonts and pictures.
// With FAKES=on without the files of the fakes, and with FAKES=off all of them. So nothing can hide among the fakes.
// Time: from the address to Today with its live window, with nothing kept from before. The spec names no number for "mid-range", so it's
// the slower computer that MOV-7 names: this one, slowed 4 times. The middle one of 5 runs counts, since other work on the machine
// makes a run slower and never quicker.
import { readdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { type App, atRest, expect, test, WINDOW } from './app.ts';
import { buildApp, type Mode } from './serve.ts';

const MOST_BYTES = 250_000;
const MOST_MS = 1500;
const SLOWER = 4;
const RUNS = 5;
const TODAY_IS_THERE = `main h1 && ${WINDOW}`;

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
    todayAt?: Promise<number>;
  }
}
const slowed = async (page: Page): Promise<void> => {
  await page.addInitScript((what) => {
    window.todayAt = window.see.shownAt(what);
  }, TODAY_IS_THERE);
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
};
test('SHL-1: shows Today in under 1.5 seconds on a slower computer', async ({ app }) => {
  const times: number[] = [];
  for (let run = 0; run < RUNS; run += 1) {
    const page = await app.open({ before: slowed });
    times.push(await page.evaluate(() => window.todayAt ?? Number.POSITIVE_INFINITY));
  }
  const middle = times.sort((a, b) => a - b)[Math.floor(RUNS / 2)];
  expect(middle, `ms until Today was there, in ${RUNS} runs: ${times.map(Math.round).join(', ')}`).toBeLessThan(
    MOST_MS,
  );
});
