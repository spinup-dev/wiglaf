// pnpm gen calls make(): the lists of blocks, actors, routes, channels and products, read from their folders.
// It only looks at names. Nothing it lists is run while the lists are made.
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RegistryEntry, RegistryGroups } from './types.ts';

export const OUTPUT = 'packages/registry/generated.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ROUTES = 'services/gateway/src/routes';
/** What all channels share lies beside them, and is no channel: packet K27. */
const SHARED_BY_CHANNELS = 'core';
const CODE = /^(?!index\.)[^.]+\.ts$/;
const PRODUCT_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

const byId = (a: RegistryEntry, b: RegistryEntry): number => (a.id < b.id ? -1 : 1);
const childrenOf = (root: string, folder: string) =>
  existsSync(join(root, folder)) ? readdirSync(join(root, folder), { withFileTypes: true }) : [];

/** Each folder that holds the marker. One without it isn't ready, or is something else. */
const foldersWith = (root: string, folder: string, marker: string): RegistryEntry[] =>
  childrenOf(root, folder)
    .filter((child) => child.isDirectory() && existsSync(join(root, folder, child.name, marker)))
    .map(({ name }) => ({ id: name, path: `${folder}/${name}/${marker}` }))
    .sort(byId);

/** Each <id>.ts. An index, a test and a .d.ts are none. */
const filesOf = (root: string, folder: string): RegistryEntry[] =>
  childrenOf(root, folder)
    .filter((child) => child.isFile() && CODE.test(child.name))
    .map(({ name }) => ({ id: name.slice(0, -'.ts'.length), path: `${folder}/${name}` }))
    .sort(byId);

const routesOf = (root: string): RegistryEntry[] => {
  const all = [...foldersWith(root, ROUTES, 'index.ts'), ...filesOf(root, ROUTES)].sort(byId);
  const twice = all.find(({ id }, i) => id === all[i + 1]?.id);
  if (twice) throw new Error(`${ROUTES} has both ${twice.id}.ts and ${twice.id}/index.ts. Keep one`);
  return all;
};

/** Takes the top of a repo, so a test can point it at a small one. */
export const collect = (root: string): RegistryGroups => ({
  blocks: foldersWith(root, 'packages/blocks', 'manifest.ts'),
  actors: foldersWith(root, 'services/actors/src', 'index.ts'),
  routes: routesOf(root),
  channels: foldersWith(root, 'services/gateway/src/channels', 'index.ts').filter(
    ({ id }) => id !== SHARED_BY_CHANNELS,
  ),
  products: filesOf(root, 'products'),
});

/** What products/<id>.ts exports: 'team-space' is teamSpace. */
const exportOf = ({ id, path }: RegistryEntry): string => {
  if (!PRODUCT_ID.test(id)) throw new Error(`${path}: a product is named in small letters, with - between words`);
  return id.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase());
};
const list = (name: string, type: string, lines: string[]): string =>
  [`export const ${name}: readonly ${type}[] = [`, ...lines, '];', ''].join('\n');
const entry = ({ id, path }: RegistryEntry, more = ''): string =>
  `  { id: ${JSON.stringify(id)}, path: ${JSON.stringify(path)}${more} },`;

export const render = ({ products, ...others }: RegistryGroups): string =>
  [
    '// Made by packages/registry/gen.ts from the folders. Do not edit: run `pnpm gen`.',
    ...products.map((one) => `import { ${exportOf(one)} } from ${JSON.stringify(`../../${one.path}`)};`),
    "import type { ProductEntry, RegistryEntry } from './types.ts';",
    '',
    ...Object.entries(others).map(([name, entries]: [string, readonly RegistryEntry[]]) =>
      list(
        name,
        'RegistryEntry',
        entries.map((one) => entry(one)),
      ),
    ),
    list(
      'products',
      'ProductEntry',
      products.map((one) => entry(one, `, definition: ${exportOf(one)}`)),
    ),
  ].join('\n');

export const make = (): Record<string, string> => ({ [OUTPUT]: render(collect(ROOT)) });
