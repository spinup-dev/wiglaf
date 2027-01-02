// SHL-2: the web app installs as an app and gets notices. Chrome, Edge, and Safari on a phone.
//
// Proven here, in Chromium: what Chrome and Edge ask for before they offer to install, said by the browser itself. That it opens
// without a line. That a push becomes a notice, and a press on it opens its page. That nobody is asked before they press. And what
// Safari on a phone reads: its icon, the manifest, and being asked inside the press.
// Only a real device can show: the share sheet's "Add to Home Screen", a push that comes through Apple, Google or Microsoft, and how
// the system draws the notice. Nothing here stands for those.
import type { BrowserContext, CDPSession, Page, Worker } from '@playwright/test';
import { PNG } from 'pngjs';
import { type App, atRest, expect, TASK, test } from './app.ts';

/** What a push carries, as JSON: words, and the page that a press opens. NTF-2 says that it holds words only. */
const PUSH = { title: 'Send this email to 3 people?', body: 'Priya, Arun and Kabir', open: TASK };

type Icon = { src: string; sizes?: string; type?: string; purpose?: string };
type Manifest = { name?: string; short_name?: string; start_url?: string; display?: string; icons?: Icon[] };
// The small Chromium that other tests run in refuses every notice. The whole one comes with the same `playwright install chromium`.
test.use({ channel: 'chromium' });
const WITH_WORKER = { serviceWorkers: 'allow' } as const;
const open = async (app: App): Promise<Page> => {
  const page = await app.open({ context: WITH_WORKER });
  // The worker has to be there by itself, and soon.
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active, undefined, {
    timeout: 10_000,
  });
  return page;
};
const workerOf = async (context: BrowserContext): Promise<Worker> =>
  context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));

const manifestOf = async (page: Page): Promise<{ manifest: Manifest; address: string }> => {
  const href = await page.locator('head link[rel="manifest"]').getAttribute('href');
  const address = new URL(href ?? '', page.url()).href;
  const answer = await page.request.get(address);
  expect(answer.headers()['content-type']).toMatch(/json/);
  return { manifest: (await answer.json()) as Manifest, address };
};
/** The real width of a picture, or why it is none. */
const widthOf = async (page: Page, address: string): Promise<number> => {
  const answer = await page.request.get(address);
  expect(answer.headers()['content-type'], address).toContain('image/png');
  const { width, height } = PNG.sync.read(await answer.body());
  expect(height, `${address} is a square`).toBe(width);
  return width;
};

test('SHL-2: Chrome and Edge offer to install it', async ({ app }) => {
  const page = await open(app);
  const { manifest, address } = await manifestOf(page);
  expect(manifest.name).toBeTruthy();
  expect(manifest.short_name).toBeTruthy();
  expect(manifest.display).toBe('standalone');
  expect(new URL(manifest.start_url ?? 'none:', address).origin).toBe(new URL(page.url()).origin);
  for (const size of [192, 512]) {
    const icon = manifest.icons?.find((one) => one.sizes === `${size}x${size}` && /^$|\bany\b/.test(one.purpose ?? ''));
    expect(icon, `an icon of ${size} px`).toBeDefined();
    expect(await widthOf(page, new URL(icon?.src ?? '', address).href)).toBe(size);
  }
  const session = await page.context().newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  // A window of a test has nothing kept, and the browser installs nothing from such a one. That says nothing about the app.
  expect(installabilityErrors.filter((error) => error.errorId !== 'in-incognito')).toEqual([]);
});

test('SHL-2: Safari on a phone finds its icon, and opens it as an app', async ({ app }) => {
  const page = await open(app);
  const icon = await page.locator('head link[rel="apple-touch-icon"]').first().getAttribute('href');
  expect(await widthOf(page, new URL(icon ?? '', page.url()).href)).toBeGreaterThanOrEqual(180);
  // Without these Safari keeps its own bars, and then it gives no notices either.
  expect((await manifestOf(page)).manifest.display).toBe('standalone');
  await expect(page.locator('head meta[name="viewport"]')).toHaveAttribute('content', /width=device-width/);
});

test('SHL-2: it opens without a line', async ({ app }) => {
  const page = await open(app);
  // The first visit fills what the worker keeps. The second one is already its own.
  await page.reload();
  await atRest(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.waitForLoadState('networkidle');
  await page.context().setOffline(true);
  await page.reload();
  await atRest(page);
  await page.context().setOffline(false);
});

/** Gives the worker a push, as the browser does when one comes in. */
const push = async (session: CDPSession, origin: string): Promise<void> => {
  const id = new Promise<string>((done) => {
    session.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const ours = registrations.find((one) => !one.isDeleted);
      if (ours) done(ours.registrationId);
    });
  });
  await session.send('ServiceWorker.enable');
  await session.send('ServiceWorker.deliverPushMessage', {
    origin,
    registrationId: await id,
    data: JSON.stringify(PUSH),
  });
};
type Scope = {
  registration: ServiceWorkerRegistration;
  clients: { openWindow(address: string): Promise<null> };
  WindowClient: { prototype: { focus(): Promise<unknown> } };
  NotificationEvent: new (type: string, init: { notification: Notification }) => Event;
  dispatchEvent(event: Event): boolean;
  opened?: string[];
};
/** What the browser does when a person presses the notice. It opens windows only for a real press, so here they're written down. */
const pressNotice = (worker: Worker): Promise<void> =>
  worker.evaluate(async () => {
    const scope = globalThis as unknown as Scope;
    scope.opened = [];
    scope.clients.openWindow = async (address) => {
      scope.opened?.push(new URL(address, location.href).pathname);
      return null;
    };
    scope.WindowClient.prototype.focus = async function focus() {
      return this;
    };
    const [notification] = await scope.registration.getNotifications();
    if (notification) scope.dispatchEvent(new scope.NotificationEvent('notificationclick', { notification }));
  });
const openedIn = (): string[] => (globalThis as unknown as Scope).opened ?? [];

test('SHL-2: a push becomes a notice, and a press on it opens its page', async ({ app }) => {
  const page = await open(app);
  const { origin } = new URL(page.url());
  await page.context().grantPermissions(['notifications'], { origin });
  const worker = await workerOf(page.context());
  await push(await page.context().newCDPSession(page), origin);
  const notices = () =>
    worker.evaluate(async () => {
      const scope = globalThis as unknown as Scope;
      return (await scope.registration.getNotifications()).map(({ title, body }) => ({ title, body }));
    });
  await expect.poll(notices).toEqual([{ title: PUSH.title, body: PUSH.body }]);
  await pressNotice(worker);
  await expect.poll(notices, 'a notice that was pressed is gone').toEqual([]);
  // A new window, or the one that is open already.
  const places = async () => [new URL(page.url()).pathname, ...(await worker.evaluate(openedIn))];
  await expect.poll(places).toContain(PUSH.open);
});

type Asked = { inPress: boolean };
declare global {
  interface Window {
    asked?: Asked[];
    subscribed?: (boolean | undefined)[];
  }
}
/** The browser's own question, and the push service behind it, both answered by us. Nothing leaves this machine. */
const standIn = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    window.asked = [];
    window.subscribed = [];
    let permission: NotificationPermission = 'default';
    Object.defineProperty(Notification, 'permission', { get: () => permission });
    Notification.requestPermission = async (tell) => {
      window.asked?.push({ inPress: navigator.userActivation.isActive });
      permission = 'granted';
      tell?.(permission);
      return permission;
    };
    PushManager.prototype.subscribe = async (options) => {
      window.subscribed?.push(options?.userVisibleOnly);
      const keys = { p256dh: 'made-up', auth: 'made-up' };
      const endpoint = 'https://push.example/made-up';
      return { endpoint, options, toJSON: () => ({ endpoint, keys }), getKey: () => null } as never;
    };
    PushManager.prototype.getSubscription = async () => null;
  });
test('SHL-2: nobody is asked about notices before they press', async ({ app }) => {
  const page = await app.open({ context: WITH_WORKER, before: standIn });
  await atRest(page);
  await page.waitForTimeout(3000);
  await page.locator('main h1').first().click();
  const asked = () => page.evaluate(() => window.asked);
  expect(await asked(), 'by itself, or after a press on something else').toEqual([]);
  const button = page.locator('[data-part="notices"]').first();
  if (!(await button.isVisible())) await page.locator('[data-part="account"]').press('Enter');
  await button.press('Enter');
  await expect.poll(asked).toEqual([{ inPress: true }]);
  // Without this promise to show each one, Chrome, Edge and Safari all refuse.
  await expect.poll(() => page.evaluate(() => window.subscribed)).toEqual([true]);
  // And the server is told where to send them: devices.set_push, in contracts/protocol/commands-settings.ts.
  const sent = () => page.evaluate(() => window.fakes?.client?.sent.filter((one) => one.type === 'run_command') ?? []);
  await expect
    .poll(sent)
    .toContainEqual(
      expect.objectContaining({ command: 'devices.set_push', input: expect.objectContaining({ kind: 'browser' }) }),
    );
});
