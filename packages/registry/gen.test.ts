// What the maker finds in a small tree. SHP-2 itself is in tests/packets/F14.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { collect, make, OUTPUT, render } from './gen.ts';

const roots: string[] = [];
const treeOf = (...paths: string[]): string => {
  const root = mkdtempSync(join(tmpdir(), 'registry-'));
  roots.push(root);
  for (const path of paths) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), '');
  }
  return root;
};
const idsOf = (entries: readonly { id: string }[]): string[] => entries.map(({ id }) => id);

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

test('finds each kind by the file that marks it', () => {
  const root = treeOf(
    'packages/blocks/tasks/manifest.ts',
    'services/actors/src/agent/index.ts',
    'services/gateway/src/routes/commands/index.ts',
    'services/gateway/src/channels/slack/index.ts',
    'products/sales.ts',
  );
  expect(collect(root)).toEqual({
    blocks: [{ id: 'tasks', path: 'packages/blocks/tasks/manifest.ts' }],
    actors: [{ id: 'agent', path: 'services/actors/src/agent/index.ts' }],
    routes: [{ id: 'commands', path: 'services/gateway/src/routes/commands/index.ts' }],
    channels: [{ id: 'slack', path: 'services/gateway/src/channels/slack/index.ts' }],
    products: [{ id: 'sales', path: 'products/sales.ts' }],
  });
});

test('gives the same order on every machine', () => {
  const root = treeOf(...['c', 'a', 'b'].flatMap((id) => [`packages/blocks/${id}/manifest.ts`, `products/${id}.ts`]));
  expect(idsOf(collect(root).blocks)).toEqual(['a', 'b', 'c']);
  expect(idsOf(collect(root).products)).toEqual(['a', 'b', 'c']);
});

test('passes over what only looks like one', () => {
  const root = treeOf(
    'packages/blocks/started/notes.md',
    'packages/blocks/manifest.ts',
    'services/actors/src/compose/g1.ts',
    'services/gateway/src/routes/index.ts',
    'services/gateway/src/channels/core/index.ts',
    'products/index.ts',
    'products/sales.test.ts',
    'products/sales.d.ts',
    'products/sales.json',
    'products/old/sales.ts',
  );
  expect(collect(root)).toEqual({ blocks: [], actors: [], routes: [], channels: [], products: [] });
});

test('finds nothing where there are no folders yet', () => {
  expect(collect(treeOf())).toEqual({ blocks: [], actors: [], routes: [], channels: [], products: [] });
});

test('takes a route that is one file, among those that are folders', () => {
  const routes = 'services/gateway/src/routes';
  const root = treeOf(`${routes}/uploads/index.ts`, `${routes}/speech.ts`, `${routes}/commands/index.ts`);
  expect(collect(root).routes).toEqual([
    { id: 'commands', path: `${routes}/commands/index.ts` },
    { id: 'speech', path: `${routes}/speech.ts` },
    { id: 'uploads', path: `${routes}/uploads/index.ts` },
  ]);
});

test('refuses one route in two places', () => {
  const routes = 'services/gateway/src/routes';
  const root = treeOf(`${routes}/speech.ts`, `${routes}/speech/index.ts`, `${routes}/uploads.ts`);
  expect(() => collect(root)).toThrow(`${routes} has both speech.ts and speech/index.ts. Keep one`);
});

test('writes the lists as code, and a product with what its file exports', () => {
  const root = treeOf('packages/blocks/tasks/manifest.ts', 'products/new-team-space.ts');
  expect(
    render(collect(root)),
  ).toBe(`// Made by packages/registry/gen.ts from the folders. Do not edit: run \`pnpm gen\`.
import { newTeamSpace } from "../../products/new-team-space.ts";
import type { ProductEntry, RegistryEntry } from './types.ts';

export const blocks: readonly RegistryEntry[] = [
  { id: "tasks", path: "packages/blocks/tasks/manifest.ts" },
];

export const actors: readonly RegistryEntry[] = [
];

export const routes: readonly RegistryEntry[] = [
];

export const channels: readonly RegistryEntry[] = [
];

export const products: readonly ProductEntry[] = [
  { id: "new-team-space", path: "products/new-team-space.ts", definition: newTeamSpace },
];
`);
});

test.each(['Sales', '2sales', 'sales-', 'sales_eu', 'my sales'])('refuses a product named %s', (id) => {
  const root = treeOf(`products/${id}.ts`);
  expect(() => render(collect(root))).toThrow(`products/${id}.ts: a product is named in small letters`);
});

test('makes one file, from this repo', () => {
  const made = make();
  expect(Object.keys(made)).toEqual([OUTPUT]);
  expect(made[OUTPUT]).toContain('path: "products/assistant.ts", definition: assistant');
});
