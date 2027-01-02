// pnpm gen calls make(): the block, actor, route and product registries, read from their folders.
// Nobody edits a shared list: add the folder (or the product file) and run pnpm gen.
//
// Where each kind lives, and the file that says a folder is one of that kind (see tests/packets/F14/built.ts):
//   block   packages/blocks/<id>/manifest.ts
//   actor   services/actors/src/<kind>/index.ts
//   route   services/gateway/src/routes/<name>/index.ts
//   product products/<id>.ts
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RegistryEntry, RegistryGroups } from './types.ts';

/** The one file this maker writes. It lies under this package and has "generated" in its name, as the gen rules require. */
export const OUTPUT = 'packages/registry/generated.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SKIP = new Set(['node_modules', '.git']);
const PRODUCT_SUFFIX = '.ts';
const NOT_A_PRODUCT = /\.(test|spec|d)\.ts$/;

const byId = (a: RegistryEntry, b: RegistryEntry): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const posix = (...parts: string[]): string => parts.join('/');
const quote = (value: string): string => JSON.stringify(value);

/** Child folders of `folder` that hold `marker`. The folder name is the id. A stray folder without the marker is not one. */
export const folderEntries = (root: string, folder: string, marker: string): RegistryEntry[] => {
  const at = join(root, ...folder.split('/'));
  if (!existsSync(at)) return [];
  return readdirSync(at, { withFileTypes: true })
    .filter((child) => child.isDirectory() && !SKIP.has(child.name) && existsSync(join(at, child.name, marker)))
    .map((child) => ({ id: child.name, path: posix(folder, child.name, marker) }))
    .sort(byId);
};

/** Product files directly in products/: <id>.ts. Test and declaration files are not products. */
export const productEntries = (root: string): RegistryEntry[] => {
  const folder = 'products';
  const at = join(root, folder);
  if (!existsSync(at)) return [];
  return readdirSync(at, { withFileTypes: true })
    .filter((child) => child.isFile() && child.name.endsWith(PRODUCT_SUFFIX) && !NOT_A_PRODUCT.test(child.name))
    .map((child) => ({ id: child.name.slice(0, -PRODUCT_SUFFIX.length), path: posix(folder, child.name) }))
    .sort(byId);
};

/** Reads the four folders of a repo. Kept apart from make() so a unit test can point it at a small tree. */
export const collect = (root: string): RegistryGroups => ({
  blocks: folderEntries(root, 'packages/blocks', 'manifest.ts'),
  actors: folderEntries(root, 'services/actors/src', 'index.ts'),
  routes: folderEntries(root, 'services/gateway/src/routes', 'index.ts'),
  products: productEntries(root),
});

const renderEntry = (entry: RegistryEntry): string => `  { id: ${quote(entry.id)}, path: ${quote(entry.path)} },`;

const renderList = (name: string, entries: readonly RegistryEntry[]): string =>
  `export const ${name}: readonly RegistryEntry[] = [\n${entries.map(renderEntry).join('\n')}${entries.length ? '\n' : ''}];`;

/** The generated module: data only, no imports from the folders it lists, so it stays safe to load in every program. */
export const render = (groups: RegistryGroups): string =>
  [
    '// Made by packages/registry/gen.ts from the folders. Do not edit: run `pnpm gen`.',
    "import type { RegistryEntry } from './types.ts';",
    '',
    renderList('blocks', groups.blocks),
    '',
    renderList('actors', groups.actors),
    '',
    renderList('routes', groups.routes),
    '',
    renderList('products', groups.products),
    '',
  ].join('\n');

/** pnpm gen's maker: the path it writes and what that file holds. */
export const make = (): Record<string, string> => ({ [OUTPUT]: render(collect(ROOT)) });
