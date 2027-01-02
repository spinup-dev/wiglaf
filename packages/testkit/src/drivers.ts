import type {
  BrowserDriver,
  Lease,
  ModelChunk,
  ModelRouter,
  PageTarget,
  ScreenPicture,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, expectOk, fail, NOW, ok, okVoid } from './core.ts';
import { HAND } from './samples.ts';

type BrowserSession = {
  url: string;
  title: string;
  blocked: 'captcha' | 'login' | '2fa' | 'payment' | null;
};

export const fakeBrowserDriver = (): BrowserDriver => {
  const sessions = new Map<string, BrowserSession>();
  const sessionOf = (lease: Lease): BrowserSession => {
    const found = sessions.get(lease.externalId);
    if (found) return found;
    const made: BrowserSession = { url: 'about:blank', title: 'Fake page', blocked: null };
    sessions.set(lease.externalId, made);
    return made;
  };
  return {
    id: 'fake',
    can: { click: true, signIn: true, watch: true },
    open: async (lease, url) => {
      const session = sessionOf(lease);
      session.url = url;
      session.title = 'Fake page';
      return ok({ title: session.title, finalUrl: url });
    },
    text: async (lease) => ok({ text: `Fake page text for ${sessionOf(lease).url}`, untrusted: true as const }),
    screenshot: async (lease) => ok({ fileKey: `browser/${lease.externalId}.webp`, width: 1280, height: 720 }),
    click: async (_lease: Lease, _target: PageTarget) => okVoid(),
    type: async () => okVoid(),
    press: async () => okVoid(),
    scroll: async () => okVoid(),
    back: async () => okVoid(),
    blockedBy: async (lease) => ok(sessionOf(lease).blocked),
    watch: async function* (_lease: Lease, opts): AsyncGenerator<ScreenPicture> {
      if (opts.signal.aborted) return;
      await Promise.resolve();
      yield { n: 1, at: NOW, width: opts.maxWidth, height: 1, data: '' };
    },
    input: async () => okVoid(),
    liveView: async (lease) => ok({ url: `https://live.fake/${lease.externalId}`, expiresAt: NOW + 60_000 }),
    stop: async (lease) => {
      sessions.delete(lease.externalId);
      return okVoid();
    },
  };
};

export const browserDriverSuite: PortSuite<BrowserDriver> = async (make) => {
  const driver = await make();
  const lease: Lease = { handId: HAND, epoch: 1, externalId: 'browser-suite' };
  assert(driver.id.length > 0, 'BrowserDriver.id must be set');
  assert(typeof driver.can.click === 'boolean', 'BrowserDriver.can.click must be boolean');
  const opened = expectOk(await driver.open(lease, 'https://example.invalid'), 'BrowserDriver.open');
  assert(opened.title.length > 0, 'BrowserDriver.open must return a title');
  const text = expectOk(await driver.text(lease), 'BrowserDriver.text');
  assert(text.untrusted === true, 'BrowserDriver.text must be untrusted');
  expectOk(await driver.screenshot(lease), 'BrowserDriver.screenshot');
  expectOk(await driver.click(lease, { selector: 'button' }), 'BrowserDriver.click');
  expectOk(await driver.type(lease, 'hello'), 'BrowserDriver.type');
  expectOk(await driver.press(lease, 'Enter'), 'BrowserDriver.press');
  expectOk(await driver.scroll(lease, { dx: 0, dy: 10 }), 'BrowserDriver.scroll');
  expectOk(await driver.back(lease), 'BrowserDriver.back');
  expectOk(await driver.blockedBy(lease), 'BrowserDriver.blockedBy');
  if (driver.watch) {
    const iterable = driver.watch(lease, { maxPerSecond: 1, maxWidth: 64, signal: new AbortController().signal });
    assert(typeof iterable[Symbol.asyncIterator] === 'function', 'BrowserDriver.watch must be async iterable');
  }
  if (driver.input)
    expectOk(await driver.input(lease, { kind: 'key', key: 'Enter', down: true }), 'BrowserDriver.input');
  if (driver.liveView) expectOk(await driver.liveView(lease), 'BrowserDriver.liveView');
  expectOk(await driver.stop(lease), 'BrowserDriver.stop');
};

export const fakeModelRouter = (): ModelRouter => ({
  stream: async (request) => {
    if (request.messages.length === 0) return fail('BAD_INPUT', 'at least one message is required');
    const chunks: ModelChunk[] = [
      { type: 'text', delta: 'Fake answer' },
      {
        type: 'end',
        usage: { input: 1, cached: 0, output: 2 },
        usd: 0.001,
        model: 'fake-model',
        paidBy: 'house',
      },
    ];
    return ok(
      (async function* (): AsyncGenerator<ModelChunk> {
        for (const chunk of chunks) yield chunk;
      })(),
    );
  },
});

export const modelRouterSuite: PortSuite<ModelRouter> = async (make) => {
  const router = await make();
  const streamed = expectOk(
    await router.stream({
      taskClass: 'triage',
      sources: [],
      needs: [],
      messages: [{ role: 'user', content: 'Hello' }],
      tools: [],
      stablePrefixHash: '0'.repeat(64),
      maxUsd: 0.1,
    }),
    'ModelRouter.stream',
  );
  const chunks: ModelChunk[] = [];
  for await (const chunk of streamed) chunks.push(chunk);
  assert(chunks.at(-1)?.type === 'end', 'ModelRouter.stream must end with an end chunk');
};
