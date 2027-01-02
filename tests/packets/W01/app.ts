// How the W01 tests start the web app, and all that they ask of it. Whoever builds apps/web reads this file first.
//
// 1. STARTING IT. `vite build`, run in apps/web with its own vite.config.ts, gives static files with one index.html for every
//    address, as deploy/single/Caddyfile serves them. FAKES=on joins the app to fakeClient() of packages/testkit, FAKES=off to the
//    real client of packages/client, which here finds no server. What only the fakes need is in files that are named fakes*, so SHL-1
//    can leave it out, and FAKES=off makes none.
//    The tests serve those files on localhost with the headers of that Caddyfile. With FAKES=on the app asks no server for anything.
//
// 2. WHO, WHEN AND WHERE. With FAKES=on the app starts from `window.fakes` (`Given`, below):
//        const given = (window.fakes ??= { world: makeLanternWorld() });
//        given.client = fakeClient(given.world, given.with);
//        for (const [command, answer] of Object.entries(given.answers ?? {})) given.client.answer(command, answer);
//    So opened by hand it shows Lantern Events, as Meera, at 9:10. A test sets window.fakes before the page starts. The person and
//    the time are in the world, the other workspaces in `with.others`, the language in `with.me` and, like the theme, in the answer
//    to `settings.get`. An answer that the app needs and the world doesn't have (`settings.get` when opened by hand, `blocks.list`) it
//    gives by itself, before these.
//
// 3. THE TWO SAMPLE PAGES (SPEC.md 14.5). Each has its title in an h1, in <main>.
//    /                              Today. It holds the live window of the photographers' task: a link to the other page, which shows
//                                   the task's title. An answer that is being written (token_delta) stands in [data-part="said"].
//                                   With `live` it's a live screen, and the left bar folds (SPEC.md 14.2).
//    /tasks/find-5-photographers    That task, its title in the h1. [data-part="row"] opens a panel at the side, [data-move="side"],
//                                   and Esc closes it. Esc with no panel open, and the browser's back button, lead back to Today.
//
// 4. NAMES. Those of the drawings, in data-part: sidebar, rail, account. Those of design/motion.json, in data-move: new-page,
//    window, side, folded-bar, note. Places in the left bar are links. [data-part="account"] opens a role="menu", where each other
//    workspace is a menuitem with its name, or stands behind one that says "Switch workspace".
//    The button that turns notices on is [data-part="notices"], on Today or in that menu. Once there is a yes it runs `devices.set_push`.
//
// 5. ELSEWHERE. A push carries { title, body, open } as JSON, and `open` is the address of a page (SHL-2.spec.ts). The line that says the
//    connection is gone is also held out in a drawn.tsx of apps/web, as `moves: { offline }` (contracts/protocol/drawn.ts).
import { type BrowserContextOptions, test as base, expect, type Page } from '@playwright/test';
import type { Me } from '../../../contracts/protocol/client.ts';
import type { ClientCommand, ServerEvent } from '../../../contracts/protocol/wire.ts';
import type { LanternWorld } from '../../../packages/testkit/world/index.ts';
import { type Mode, serveApp } from './serve.ts';
import { onlyOne } from './turn.ts';
import { watcher } from './watcher.ts';
import { given } from './worlds.ts';

/** The part of fakeClient() that the tests use. */
type FakeClient = {
  emit(event: ServerEvent): void;
  setLine(line: 'online' | 'offline' | 'behind'): void;
  readonly sent: readonly ClientCommand[];
};
export type Given = {
  world: LanternWorld;
  with?: { others?: readonly LanternWorld[]; me?: Partial<Me> };
  answers?: Record<string, { kind: 'done'; output: unknown }>;
  live?: boolean;
  /** Put there by the app, before it draws. */
  client?: FakeClient;
};
declare global {
  interface Window {
    fakes?: Given;
  }
}

export const TODAY = '/';
export const TASK = '/tasks/find-5-photographers';
/** The live window on Today: the way to the task, which isn't in the left bar. */
export const WINDOW = `main a[href="${TASK}"]`;
export const BAR = '[data-part="sidebar"], [data-part="rail"]';

export type Opening = {
  path?: string;
  given?: Given;
  context?: BrowserContextOptions;
  mode?: Mode;
  /** Left out: until the page has its title. */
  waits?: boolean;
  /** Before anything of the page runs. */
  before?(page: Page): Promise<unknown>;
};
export type App = { open(how?: Opening): Promise<Page> };

/** Whether anything that `selector` names can be seen. What is there and wholly see-through can't. */
export const shows = (page: Page, selector: string): Promise<boolean> =>
  page.evaluate(
    (all) =>
      [...document.querySelectorAll(all)].some((el) =>
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      ),
    selector,
  );

/** What no page of ours may do, whatever else a test looks at. */
const faultsOf = (page: Page, origin: string, mode: Mode): string[] => {
  const faults: string[] = [];
  const isOurs = (address: string): boolean => {
    const { protocol, host } = new URL(address);
    return !['http:', 'https:', 'ws:', 'wss:'].includes(protocol) || host === new URL(origin).host;
  };
  const ask = (address: string): void => {
    if (!isOurs(address)) faults.push(`asks another host: ${address}`);
  };
  page.on('request', (request) => ask(request.url()));
  page.on('websocket', (socket) => ask(socket.url()));
  page.on('pageerror', (error) => faults.push(`throws: ${error.message}`));
  page.on('console', (said) => {
    // Without a server behind it, the browser itself writes down each refused call of the real pieces.
    if (said.type() === 'error' && mode === 'on') faults.push(`an error in the console: ${said.text()}`);
  });
  return faults;
};

const atRest = async (page: Page): Promise<void> => {
  await expect(page.locator('main h1').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
};

type Options = { turn: undefined; app: App };
export const test = base.extend<Options>({
  // One at a time on this machine: these tests count frames and milliseconds, and the others would stand in their way.
  turn: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the names of the fixtures from this pattern
    async ({}, use) => {
      const release = await onlyOne();
      await use(undefined);
      release();
    },
    { auto: true, timeout: 900_000 },
  ],
  app: [
    async ({ browser, turn }, use) => {
      void turn;
      const opened: { faults: string[]; close(): Promise<void> }[] = [];
      await use({
        open: async ({
          path = TODAY,
          given: start = given(),
          context: how = {},
          mode = 'on',
          waits = true,
          before,
        } = {}) => {
          const { origin, close } = await serveApp(mode);
          const context = await browser.newContext({
            viewport: { width: 1440, height: 900 },
            timezoneId: 'Asia/Kolkata',
            locale: 'en-IN',
            baseURL: origin,
            serviceWorkers: 'block',
            ...how,
          });
          const page = await context.newPage();
          opened.push({ faults: faultsOf(page, origin, mode), close: () => context.close().then(close) });
          await page.addInitScript(watcher);
          await page.addInitScript((fakes) => {
            window.fakes = fakes;
          }, start);
          await before?.(page);
          await page.goto(path);
          if (mode === 'on' && waits) await atRest(page);
          return page;
        },
      });
      for (const one of opened) await one.close();
      expect(
        opened.flatMap((one) => one.faults),
        'the app runs without a fault, and alone',
      ).toEqual([]);
    },
    { timeout: 180_000 },
  ],
});
export { atRest, expect };
