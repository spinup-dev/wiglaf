// The registry maker reads folders. These tests build a small tree and check what it finds,
// plus that the file gen makes in this repo names the two products. The packet rule is SHP-2.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, expect, test } from 'vitest';
import { collect, make, OUTPUT, render } from './gen.ts';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');

const roots: string[] = [];
const tree = (): string => {
  const root = mkdtempSync(join(tmpdir(), 'f14-registry-'));
  roots.push(root);
  return root;
};
const put = (root: string, path: string, body = ''): void => {
  mkdirSync(join(root, path.split('/').slice(0, -1).join('/')), { recursive: true });
  writeFileSync(join(root, path), body);
};

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

test('finds a block, actor, route and product by their folder markers, sorted by id', () => {
  const root = tree();
  put(root, 'packages/blocks/beta/manifest.ts');
  put(root, 'packages/blocks/alpha/manifest.ts');
  put(root, 'packages/blocks/stray-without-manifest/notes.txt');
  put(root, 'services/actors/src/zed/index.ts');
  put(root, 'services/gateway/src/routes/onboarding/index.ts');
  put(root, 'products/one.ts');
  put(root, 'products/two.test.ts');

  const found = collect(root);

  expect(found.blocks.map((e) => e.id)).toEqual(['alpha', 'beta']);
  expect(found.blocks[0]).toEqual({ id: 'alpha', path: 'packages/blocks/alpha/manifest.ts' });
  expect(found.actors).toEqual([{ id: 'zed', path: 'services/actors/src/zed/index.ts' }]);
  expect(found.routes).toEqual([{ id: 'onboarding', path: 'services/gateway/src/routes/onboarding/index.ts' }]);
  expect(found.products.map((e) => e.id)).toEqual(['one']);
});

test('an absent folder is an empty list, never a throw', () => {
  const root = tree();
  expect(collect(root)).toEqual({ blocks: [], actors: [], routes: [], products: [] });
});

test('renders a generated module that names every id and declares the entry type', () => {
  const root = tree();
  put(root, 'products/probe-product.ts');
  const text = render(collect(root));
  expect(text).toContain("import type { RegistryEntry } from './types.ts';");
  expect(text).toContain('export const products: readonly RegistryEntry[] = [');
  expect(text).toContain('id: "probe-product"');
});

test('make() writes only the generated registry, and this repo names assistant and sales', () => {
  const made = make();
  expect(Object.keys(made)).toEqual([OUTPUT]);
  const text = made[OUTPUT] ?? '';
  expect(text).toContain('id: "assistant"');
  expect(text).toContain('id: "sales"');
  expect(text).toBe(render(collect(REPO)));
});
