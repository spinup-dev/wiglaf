// The page of harness.tsx in a real browser, with its clock held still, and the same server as in the other tests behind it.
// Nothing leaves this machine: every request and every line of the page is answered here.
import type { BrowserContext, Page, Route, WebSocketRoute } from '@playwright/test';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import { DONE } from './actor.ts';
import { type Asked, doorAt } from './built.ts';
import { contactsOf, HOME, LANTERN, MINUTE, NINE_TWELVE, SECOND } from './people.ts';
import { Server } from './server.ts';

const ADDRESS = 'https://app.test';
const HTML =
  '<!doctype html><html lang="en"><body><div id="root"></div><script src="/harness.js"></script></body></html>';

let code: Promise<string> | undefined;
const bundle = async (): Promise<string> => {
  const alias = [
    { find: 'virtual:client/web', replacement: doorAt('web/index.ts') },
    { find: 'virtual:client', replacement: doorAt('index.ts') },
  ];
  const made = await build({
    root: import.meta.dirname,
    configFile: false,
    logLevel: 'error',
    plugins: [react()],
    define: { 'process.env.NODE_ENV': '"production"' },
    resolve: { alias, dedupe: ['react', 'react-dom'] },
    build: { write: false, lib: { entry: 'harness.tsx', name: 'page', formats: ['iife'] } },
  });
  const [first] = Array.isArray(made) ? made : [made];
  if (!first || !('output' in first)) throw new Error('Vite gave no bundle');
  return first.output[0].code;
};

const answerPage = async (route: Route, server: Server): Promise<void> => {
  const request = route.request();
  const { pathname } = new URL(request.url());
  if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: HTML });
  if (pathname === '/harness.js') {
    code ??= bundle();
    return route.fulfill({ contentType: 'text/javascript', body: await code });
  }
  const sent = request.postData();
  const asked: Asked = {
    method: request.method() === 'GET' ? 'GET' : 'POST',
    path: pathname,
    headers: request.headers(),
    body: sent ? JSON.parse(sent) : undefined,
  };
  try {
    const { status, body } = await server.ask(asked);
    await route.fulfill({ status, json: body });
  } catch {
    await route.abort('internetdisconnected');
  }
};
const answerLine = (route: WebSocketRoute, server: Server): void => {
  const { pathname, search } = new URL(route.url());
  const line = server.connect(`${pathname}${search}`, route.protocols(), {
    opened: () => undefined,
    heard: (text) => route.send(text),
    // A page may not be given 1006 by hand, so it gets one of our own.
    closed: (number) => void route.close({ code: number === 1006 ? 4006 : number }),
  });
  route.onMessage((text) => line.send(String(text)));
  route.onClose(() => line.close());
};

export class Desk {
  #now = NINE_TWELVE;
  readonly server = new Server(() => this.#now);
  readonly #context: BrowserContext;
  readonly #pages: Page[] = [];
  constructor(context: BrowserContext) {
    this.#context = context;
    for (const ws of [LANTERN, HOME])
      this.server.agent(ws).decide = (act) =>
        act.what === 'contacts.find' ? { kind: 'done', output: contactsOf(ws) } : DONE;
  }
  get agent() {
    return this.server.agent(LANTERN);
  }
  /** One more tab. */
  async tab(): Promise<Page> {
    const page = await this.#context.newPage();
    this.#pages.push(page);
    await page.route(`${ADDRESS}/**`, (route) => answerPage(route, this.server));
    await page.routeWebSocket(/\/socket\//, (route) => answerLine(route, this.server));
    await page.clock.install({ time: this.#now - SECOND });
    await page.goto(ADDRESS);
    await page.clock.pauseAt(this.#now);
    await page.evaluate(() => window.harness.open());
    return page;
  }
  /** The time goes on by this much, for the server and for every page. */
  async pass(ms: number): Promise<void> {
    this.#now += ms;
    for (const page of this.#pages) await page.clock.runFor(ms);
  }
  /** The time goes on, a second at a time, until this is so. It's the page's time, so nobody waits for it. */
  async until(what: string, isSo: () => boolean | Promise<boolean>): Promise<void> {
    for (let second = 0; second < 120; second += 1) {
      if (await isSo()) return;
      await this.pass(SECOND);
    }
    throw new Error(`expect(${what}) did not become true within two minutes of the page's time`);
  }
  async fly(): Promise<void> {
    this.server.isUp = false;
    this.server.cut();
    await this.#context.setOffline(true);
  }
  async land(): Promise<void> {
    this.server.isUp = true;
    await this.#context.setOffline(false);
  }
}

export const line = (page: Page) => page.getByTestId('line');
/** The page is drawn and its line is up. */
export const isReady = (page: Page) => async (): Promise<boolean> =>
  (await line(page).textContent()) === 'online' &&
  (await page.getByTestId('contacts').getAttribute('data-state')) === 'ready';
export const TEN_MINUTES = 10 * MINUTE;

/** Everything this address keeps in the browser: databases, both storages, caches and cookies. */
export const keptIn = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const asked = <T>(request: IDBRequest<T>): Promise<T> =>
      new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const found: unknown[] = [document.cookie, { ...window.localStorage }, { ...window.sessionStorage }];
    for (const { name = '' } of await indexedDB.databases()) {
      const db = await asked(indexedDB.open(name));
      for (const store of db.objectStoreNames) {
        const rows = db.transaction(store).objectStore(store);
        found.push(name, store, await asked(rows.getAllKeys()), await asked(rows.getAll()));
      }
      db.close();
    }
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) found.push(request.url, await (await cache.match(request))?.text());
    }
    return JSON.stringify(found);
  });
