// What F14 builds, as its tests call it.
//
// packages/registry/gen.ts, called by pnpm gen (tools/gen/main.ts), writes the registry from the folders:
// - a block is packages/blocks/<id>/manifest.ts
// - an actor is services/actors/src/<kind>/index.ts
// - a route is services/gateway/src/routes/<name>/index.ts
// - a product is products/<id>.ts
// The made files lie under packages/registry and have "generated" in their name (the repo's rule for made files).
// packages/registry/index.ts is the front door. products/assistant.ts and products/sales.ts are the first products.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { HERE, Repo } from '../F01/help.ts';

const NEEDED = ['packages/registry/gen.ts', 'packages/registry/index.ts', 'products/assistant.ts', 'products/sales.ts'];

/** Throws the words the gate looks for until F14 has built the registry and the two product lists. */
export const requireBuilt = (): void => {
  const missing = NEEDED.find((path) => !existsSync(join(HERE, path)));
  if (missing) throw new Error(`not built: F14. There is no ${missing}`);
};

/** A small copy of this repo with F14's files, the real gen tools and the contracts they read. */
export const copyRepo = (): Repo => {
  requireBuilt();
  const repo = new Repo({ '.gitignore': 'node_modules/\ntarget/\n' });
  repo.take(
    'package.json',
    'Cargo.toml',
    'UPSTREAM.md',
    'tsconfig.json',
    'deploy/.env.example',
    'tests/package.json',
    'tools',
    'contracts/protocol',
    'packages/registry',
    'packages/protocol',
    'products',
  );
  for (const name of ['icons.json', 'motion.json', 'parts.json', 'screens.json', 'story.json', 'tokens.json']) {
    repo.take(`design/${name}`);
  }
  for (const folder of ['packages/blocks', 'services/actors/src', 'services/gateway/src/routes', 'products']) {
    mkdirSync(join(repo.root, folder), { recursive: true });
  }
  repo.link('node_modules', join(HERE, 'node_modules'));
  for (const folder of ['packages/registry', 'products']) {
    rmSync(join(repo.root, folder, 'node_modules'), { recursive: true, force: true });
    for (const name of ['protocol', 'registry']) {
      const target = join(repo.root, name === 'protocol' ? 'packages/protocol' : 'packages/registry');
      const link = `${folder}/node_modules/@app/${name}`;
      mkdirSync(dirname(join(repo.root, link)), { recursive: true });
      repo.link(link, target);
    }
  }
  return repo;
};

/** All files under packages/registry that pnpm gen made. */
export const registryFiles = (root: string): string[] => {
  const base = join(root, 'packages/registry');
  if (!existsSync(base)) return [];
  return readdirSync(base, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.parentPath.includes('node_modules'))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => /(^|\/)generated(\/|\.)/.test(relative(base, path)))
    .sort();
};

/** Everything the registry says, as one text. */
export const registryText = (root: string): string => {
  const files = registryFiles(root);
  if (!files.length) throw new Error('not built: F14. pnpm gen wrote no file named generated under packages/registry');
  return files.map((path) => readFileSync(path, 'utf8')).join('\n');
};

/** A new block, actor, route and product, each with a name of its own. */
export const SAMPLES = {
  'packages/blocks/probe-block/manifest.ts': `export const manifest = {
  id: 'probe-block',
  version: '0.0.0',
  name: 'Probe block',
  icon: 'box',
  stores: 'nothing',
  pages: [],
  items: [],
  commands: [],
  events: [],
};
export const block = manifest;
export default manifest;
`,
  'services/actors/src/probe-actor/index.ts': `export const actor = { id: 'probe-actor' };
export const createActor = () => actor;
export default actor;
`,
  'services/gateway/src/routes/probe-route/index.ts': `export const route = { path: '/probe-route' };
export default route;
`,
  'products/probe-product.ts': `const product = {
  id: 'probe-product',
  hosts: ['probe-product.example'],
  actorKind: 'agent',
  defaultSandboxTier: 0,
  defaultBrowserTier: 1,
  brief: false,
  blocks: [],
  home: 'today',
  layout: 'chat_only',
};
export const probeProduct = product;
export default product;
`,
} as const;

export const SAMPLE_IDS = ['probe-block', 'probe-actor', 'probe-route', 'probe-product'] as const;
