// The three pages in a real browser, at https://wiglaf.example. Every request is answered here, so nothing leaves this machine:
// our own addresses by server.ts, and another site by an empty page with its name.
import { test as base, expect, type Locator, type Page, type Route } from '@playwright/test';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import { doorAt, type Papers } from './built.ts';
import { LINK, PROVIDER, Server, TOKEN } from './server.ts';

export const HOME = 'https://wiglaf.example';
export const SIGN_IN = '/sign-in';
export const SIGN_UP = '/sign-up';
export const JOIN = `/join/${TOKEN}`;
/** Versions that nobody would guess. */
export const PAPERS = [
  { document: 'terms', version: '2026-11-30', url: `${HOME}/terms` },
  { document: 'privacy', version: '2026-12-07', url: `${HOME}/privacy` },
] as const satisfies Papers;
/** The words of the mockups for each way in. */
export const PAGES = [
  { path: SIGN_IN, google: 'Continue with Google', apple: 'Continue with Apple' },
  { path: SIGN_UP, google: 'Continue with Google', apple: 'Continue with Apple' },
  { path: JOIN, google: 'Join with Google', apple: 'Join with Apple' },
] as const;
export const SEND = 'Email me a link';

type Bundle = { js: string; css: string };
const makeBundle = async (): Promise<Bundle> => {
  const built = await build({
    root: import.meta.dirname,
    configFile: false,
    logLevel: 'error',
    plugins: [react(), tailwind()],
    define: { 'process.env.NODE_ENV': '"production"' },
    resolve: { alias: { 'virtual:sign-in': doorAt('web/index.tsx') }, dedupe: ['react', 'react-dom'] },
    build: { write: false, lib: { entry: 'harness.tsx', name: 'page', formats: ['iife'] } },
  });
  const [first] = Array.isArray(built) ? built : [built];
  if (!first || !('output' in first)) throw new Error('Vite gave no bundle');
  const css = first.output.flatMap((file) => (file.type === 'asset' && file.fileName.endsWith('.css') ? [file] : []));
  return { js: first.output[0].code, css: css.map(({ source }) => String(source)).join('\n') };
};
let made: Promise<Bundle> | undefined;
const bundle = (): Promise<Bundle> => {
  made ??= makeBundle();
  return made;
};

const HTML = `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><title>Wiglaf</title><link rel="icon" href="data:,">
<link rel="stylesheet" href="/harness.css"></head><body><div id="root"></div><script src="/harness.js"></script></body></html>`;

const bodyOf = (text: string | null): Record<string, unknown> => {
  try {
    return JSON.parse(text ?? '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
};
const answerApi = async (route: Route, server: Server): Promise<void> => {
  const request = route.request();
  const { pathname: path, search } = new URL(request.url());
  const body = { ...Object.fromEntries(new URLSearchParams(search)), ...bodyOf(request.postData()) };
  const answer = await server.answer({ method: request.method(), path, headers: request.headers(), body });
  if (answer === 'line down') return route.abort('internetdisconnected');
  if (typeof answer.body === 'string')
    return route.fulfill({ status: answer.status, contentType: 'text/html', body: answer.body });
  return route.fulfill({ status: answer.status, json: answer.body });
};

/** Someone who isn't signed in, in front of our pages. */
export class Visitor {
  readonly server = new Server();
  /** Every other site that the page went to or asked. */
  readonly outside: string[] = [];
  readonly page: Page;
  constructor(page: Page) {
    this.page = page;
  }
  readonly route = async (route: Route): Promise<void> => {
    const { origin, pathname, hostname } = new URL(route.request().url());
    if (origin !== HOME) {
      this.outside.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: `<h1>${hostname}</h1>` });
    }
    if (/^\/(api|oauth)\//.test(pathname)) return answerApi(route, this.server);
    const { js, css } = await bundle();
    if (pathname === '/harness.js') return route.fulfill({ contentType: 'text/javascript', body: js });
    if (pathname === '/harness.css') return route.fulfill({ contentType: 'text/css', body: css });
    return route.fulfill({ contentType: 'text/html', body: HTML });
  };
  /** Opens one of our addresses, and waits until the page is there. */
  async open(address: string): Promise<void> {
    await this.page.goto(new URL(address, HOME).href);
    await expect(this.page.locator('h1, h2, button, [role=heading]').first()).toBeVisible();
    await this.page.evaluate(() => document.fonts.ready);
  }
  /** Opens a page with its ways in. An invitation has been read by then. */
  async openReady(address: string): Promise<void> {
    await this.open(address);
    await expect(this.at(SEND)).toBeVisible();
  }
  /** A button or a link with exactly these words. */
  at(words: string | RegExp): Locator {
    const named = { name: words, exact: true };
    return this.page.getByRole('button', named).or(this.page.getByRole('link', named));
  }
  get field(): Locator {
    return this.page.getByRole('textbox');
  }
  async askForLink(email: string): Promise<void> {
    await this.field.fill(email);
    await this.at(SEND).click();
  }
  /** Each line that can be seen now. A part that was folded away may keep its old words, and they don't count. */
  words(): Promise<string[]> {
    return this.page.evaluate(() => {
      const isSeen = (el: Element): boolean =>
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        !el.closest('[aria-hidden=true], script, style');
      const lineOf = (el: Element): Element =>
        el.parentElement && getComputedStyle(el).display === 'inline' ? lineOf(el.parentElement) : el;
      const lines = new Map<Element, string>();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const { parentElement: parent, textContent } = walker.currentNode;
        if (!parent || !isSeen(parent)) continue;
        const line = lineOf(parent);
        lines.set(line, (lines.get(line) ?? '') + textContent);
      }
      return [...lines.values()].map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
    });
  }
  /** What the page says now and didn't before. Waits until there is something. */
  async newWords(before: readonly string[]): Promise<string> {
    const fresh = async () => (await this.words()).filter((line) => !before.includes(line)).join('\n');
    await expect.poll(fresh, 'the page says something about it').not.toBe('');
    // What comes a moment later belongs to it too.
    await this.page.waitForTimeout(150);
    return fresh();
  }
}

export const test = base.extend<{ visitor: Visitor }>({
  viewport: { width: 1440, height: 900 },
  locale: 'en-IN',
  timezoneId: 'Asia/Kolkata',
  contextOptions: { reducedMotion: 'reduce' },
  visitor: async ({ page }, use) => {
    // First of all, so that every test says "not built" until B13 is.
    doorAt('web/index.tsx');
    const visitor = new Visitor(page);
    const thrown: string[] = [];
    page.on('pageerror', (error) => thrown.push(error.message));
    await page.addInitScript((papers) => {
      window.papers = papers;
    }, PAPERS);
    await page.context().route('**/*', visitor.route);
    await use(visitor);
    expect(thrown, 'the page runs without a fault').toEqual([]);
  },
});
export { expect };

/** Each way in that carries a Note, pressed from a page that is open. */
export const WAYS = ['google', 'apple', 'link'] as const;
export type Way = (typeof WAYS)[number];
export const EMAIL = 'tara@harbour.example';
export const pressWay = async (visitor: Visitor, { path, ...names }: (typeof PAGES)[number], way: Way) => {
  const door = way === 'link' ? LINK : PROVIDER;
  const before = visitor.server.to(door).length;
  if (way !== 'link') await visitor.at(names[way]).click();
  else if (path === JOIN) await visitor.at(SEND).click();
  else await visitor.askForLink(EMAIL);
  await expect.poll(() => visitor.server.to(door).length, `${way} is asked for`).toBe(before + 1);
  // The sign-in service says where Google's or Apple's page is, and the browser goes there.
  if (way !== 'link') await expect(visitor.page).toHaveURL(`https://${way}.example/choose?state=s1`);
  const body: Record<string, unknown> = visitor.server.to(door).at(-1)?.body ?? {};
  return { body, note: (way === 'link' ? body.metadata : body.additionalData) as Record<string, unknown> | undefined };
};
/** An address that the page hands over, such as callbackURL, as the browser would go there. */
export const whereTo = (address: unknown): URL => new URL(String(address), HOME);
