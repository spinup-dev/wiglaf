// The sample workspace in a real browser, through Vite's dev server, as a web page would take it.
// Rule: contracts/protocol/client.ts ("packages/testkit a fakeClient(world)", for the web, the phone and the desktop)
// and SPEC.md 16.3. It was a fault until the world stopped reading design/story.json from the disk.
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { ask, momentAt, worldAt } from './ask.ts';

const ROOT = join(import.meta.dirname, '../../../..');
let server: ViteDevServer;
let url: string;

test.beforeAll(async () => {
  server = await createServer({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    appType: 'mpa',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { port: 0, strictPort: false },
  });
  await server.listen();
  const local = server.resolvedUrls?.local[0];
  if (!local) throw new Error('the dev server did not start');
  url = local;
});
test.afterAll(async () => {
  await server?.close();
});

test.use({ locale: 'hi-IN', timezoneId: 'America/New_York' });

test('makes the same bytes in a page as in Node, and answers a command there', async ({ page }) => {
  await page.route('**/empty', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(`${url}empty`);
  const inPage = await page.evaluate(
    async ([path, at]) => {
      const { makeLanternWorld, queryWorld } = await import(path as string);
      const world = makeLanternWorld({ at, as: 'Dev' });
      return [JSON.stringify(world), JSON.stringify(queryWorld(world, { command: 'today.get', args: {} }))];
    },
    ['/packages/testkit/world/index.ts', momentAt('11:40')],
  );
  const world = worldAt('11:40', 'Dev');
  expect(inPage).toEqual([JSON.stringify(world), JSON.stringify(ask(world, 'today.get', {}))]);
});
