// What held: the front door of the registry opens in a browser, from Vite's own server and from a build, on the address of each product.
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser, expect, test } from '@playwright/test';
import { build, createServer, preview, searchForWorkspaceRoot } from 'vite';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const DOOR = join(REPO, 'packages/registry/index.ts');
let root = '';

test.beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'wiglaf-f14-')));
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'index.html'), '<body><script type="module" src="/src/main.ts"></script></body>');
  // What the web app will do: pick the product by the address in the bar.
  writeFileSync(
    join(root, 'src/main.ts'),
    `import * as registry from ${JSON.stringify(DOOR)};
const appDomain = location.host.replace(/^(sales|www|other)\\./, '');
const product = registry.pickProduct(registry.products.map((one) => one.definition), { host: location.host, appDomain });
document.body.dataset.doors = Object.keys(registry).sort().join(' ');
document.body.dataset.product = product ? product.id + ' ' + product.home : 'none';
`,
  );
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

const look = async (browser: Browser, port: number): Promise<void> => {
  for (const [name, product] of [
    ['', 'assistant today'],
    ['sales.', 'sales block:records'],
    ['SALES.', 'sales block:records'],
    ['www.', 'none'],
    ['other.', 'none'],
  ]) {
    const page = await browser.newPage();
    const faults: string[] = [];
    page.on('pageerror', (error) => faults.push(String(error)));
    page.on('console', (said) => ['error', 'warning'].includes(said.type()) && faults.push(said.text()));
    await page.goto(`http://${name}localhost:${port}/`);
    await expect(page.locator('body')).toHaveAttribute('data-product', product ?? '');
    await expect(page.locator('body')).toHaveAttribute(
      'data-doors',
      'actors blocks channels pickProduct products routes',
    );
    expect(faults.filter((fault) => !fault.includes('favicon') && !fault.includes('404'))).toEqual([]);
    await page.close();
  }
};
const portOf = (server: { httpServer: { address(): unknown } | null }): number => {
  const at = server.httpServer?.address();
  if (!at || typeof at !== 'object' || !('port' in at)) throw new Error('The server has no port');
  return Number(at.port);
};
const common = () => ({ root, configFile: false as const, logLevel: 'silent' as const, cacheDir: join(root, 'cache') });

test('from the server people build with, which only opens files of this repo', async ({ browser }) => {
  // An app in apps/web may read the whole repo. The server finds that by itself from where the app stands.
  const allow = [root, searchForWorkspaceRoot(join(REPO, 'apps/web'), REPO)];
  const server = await createServer({ ...common(), server: { port: 0, fs: { strict: true, allow } } });
  await server.listen();
  await look(browser, portOf(server)).finally(() => server.close());
});

test('from a build, with nothing in it that only Node has', async ({ browser }) => {
  const made = await build({ ...common(), build: { minify: false } });
  const code = JSON.stringify(made);
  expect(code).toContain('block:records');
  expect(code).not.toMatch(/node:|__vite-browser-external|process\.|packages\/protocol/);
  const server = await preview({ ...common(), preview: { port: 0 } });
  await look(browser, portOf(server)).finally(() => server.close());
});
