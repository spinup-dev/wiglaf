import type { BrowserDriver, Lease, Result, ScreenPicture } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, MINUTE, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { checkLease } from './lease.ts';
import { openAddress } from './net-guard.ts';
import { HAND } from './samples.ts';

/** `pages`: where this one has been, the newest last. */
type Window = { epoch: number; pages: string[] };
type Driving = Pick<BrowserDriver, 'open' | 'text' | 'back'>;

const drivingOf = (windowOf: (lease: Lease) => Result<Window>): Driving => ({
  open: async (lease, url) => {
    const own = windowOf(lease);
    if (!own.ok) return own;
    const open = openAddress(url);
    if (!open.ok) return open;
    own.value.pages.push(url);
    return ok({ title: 'Fake page', finalUrl: url });
  },
  text: async (lease) => {
    const own = windowOf(lease);
    if (!own.ok) return own;
    return ok({ text: `Fake page text for ${own.value.pages.at(-1) ?? 'about:blank'}`, untrusted: true });
  },
  back: async (lease) => {
    const own = windowOf(lease);
    if (!own.ok) return own;
    if (own.value.pages.length < 2) return fail('NOT_FOUND', 'there is no page before this one');
    own.value.pages.pop();
    return okVoid();
  },
});

/** One window for each lease's machine. Every page is the same plain one: nothing on it is missing, covered or asks for a person. */
export const fakeBrowserDriver = (options: Timed = {}): BrowserDriver => {
  const now = nowOf(options);
  const windows = new Map<string, Window>();
  let views = 0;
  const windowOf = (lease: Lease): Result<Window> => {
    const own = windows.get(lease.externalId) ?? { epoch: lease.epoch, pages: [] };
    const held = checkLease(own, lease);
    if (!held.ok) return held;
    windows.set(lease.externalId, own);
    return ok(own);
  };
  /** What needs no more than the lease. */
  const answer = <T>(lease: Lease, value: () => T): Result<T> => {
    const own = windowOf(lease);
    return own.ok ? ok(value()) : own;
  };
  const act = async (lease: Lease): Promise<Result<void>> => answer(lease, () => undefined);
  return {
    id: 'fake',
    can: { click: true, signIn: true, watch: true },
    ...drivingOf(windowOf),
    screenshot: async (lease) =>
      answer(lease, () => ({ fileKey: `browser/${lease.externalId}.webp`, width: 1280, height: 720 })),
    click: act,
    type: act,
    press: act,
    scroll: act,
    input: act,
    blockedBy: async (lease) => answer(lease, () => null),
    watch: async function* (lease, { maxWidth, signal }): AsyncGenerator<ScreenPicture> {
      if (signal.aborted || !windowOf(lease).ok) return;
      yield { n: 1, at: now(), width: maxWidth, height: 1, data: '' };
    },
    liveView: async (lease) =>
      answer(lease, () => {
        views += 1;
        return { url: `https://live.fake/${lease.externalId}/${views}`, expiresAt: now() + MINUTE };
      }),
    stop: async (lease) => {
      const own = windowOf(lease);
      if (own.ok) own.value.pages = [];
      return own.ok ? okVoid() : own;
    },
  };
};

const looks = async (driver: BrowserDriver, lease: Lease): Promise<void> => {
  const first = expectOk(await driver.open(lease, 'https://example.com/first'), 'BrowserDriver.open');
  assert(first.finalUrl.length > 0, 'BrowserDriver.open must say where it is');
  const text = expectOk(await driver.text(lease), 'BrowserDriver.text');
  assert(text.untrusted === true, 'BrowserDriver.text must be untrusted');
  const inside = await driver.open(lease, 'http://169.254.169.254/latest/meta-data/');
  expectErr(inside, 'SSRF_BLOCKED', 'BrowserDriver.open inside our own network');
  expectOk(await driver.screenshot(lease), 'BrowserDriver.screenshot');
  expectOk(await driver.blockedBy(lease), 'BrowserDriver.blockedBy');
};

const clicks = async (driver: BrowserDriver, lease: Lease): Promise<void> => {
  expectOk(await driver.click(lease, { selector: 'button' }), 'BrowserDriver.click');
  expectOk(await driver.type(lease, 'hello'), 'BrowserDriver.type');
  expectOk(await driver.press(lease, 'Enter'), 'BrowserDriver.press');
  expectOk(await driver.scroll(lease, { dx: 0, dy: 10 }), 'BrowserDriver.scroll');
  expectOk(await driver.open(lease, 'https://example.com/second'), 'BrowserDriver.open');
  expectOk(await driver.back(lease), 'BrowserDriver.back');
  assert(!(await driver.back(lease)).ok, 'BrowserDriver.back must say that there is nothing before the first page');
};

/** The short one, for every driver. The whole list is in contracts/suites.md, and F17 writes it. */
export const browserDriverSuite: PortSuite<BrowserDriver> = async (make) => {
  const driver = await make();
  const old: Lease = { handId: HAND, epoch: 1, externalId: 'browser-suite' };
  const lease = { ...old, epoch: 2 };
  assert(driver.id.length > 0, 'BrowserDriver.id must be set');
  await looks(driver, lease);
  if (driver.can.click) await clicks(driver, lease);
  for await (const _ of driver.watch?.(lease, { maxPerSecond: 1, maxWidth: 64, signal: AbortSignal.abort() }) ?? []) {
    throw new Error('BrowserDriver.watch must give nothing after the signal');
  }
  if (driver.input) {
    expectOk(await driver.input(lease, { kind: 'key', key: 'Enter', down: true }), 'BrowserDriver.input');
  }
  if (driver.liveView) {
    const [one, two] = [await driver.liveView(lease), await driver.liveView(lease)];
    assert(
      one.ok && two.ok && one.value.url !== two.value.url,
      'BrowserDriver.liveView must give a new address each time',
    );
  }
  expectErr(await driver.text(old), 'STALE_LEASE', 'BrowserDriver.text on an old lease');
  expectErr(await driver.stop(old), 'STALE_LEASE', 'BrowserDriver.stop on an old lease');
  expectOk(await driver.stop(lease), 'BrowserDriver.stop');
  expectOk(await driver.stop(lease), 'BrowserDriver.stop twice');
};
