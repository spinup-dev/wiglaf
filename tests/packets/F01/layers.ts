// A small repo with a piece in each layer, and a few made-up packages in node_modules.
import { type Files, json, Repo } from './help.ts';

const OURS = ['protocol', 'tokens', 'db', 'memory', 'registry', 'testkit'];
const BLOCKS = ['tasks', 'docs'];
const THEIRS = ['react', 'react-dom', 'zod', 'lodash', 'pg'];

const manifest = (name: string): Files => ({
  [`${name}/package.json`]: json({
    name: `@app/${name.split('/').at(-1)}`,
    type: 'module',
    dependencies: Object.fromEntries(THEIRS.map((theirs) => [theirs, 'catalog:server'])),
    exports: { '.': name.includes('/blocks/') ? './manifest.ts' : './index.ts', './*': './*' },
  }),
});
const theirs = (name: string, body = 'export const made = 1;\n'): Files => ({
  [`node_modules/${name}/package.json`]: json({
    name,
    version: '1.0.0',
    type: 'module',
    exports: { '.': './index.js', './*': './*.js' },
  }),
  [`node_modules/${name}/index.js`]: body,
});
const all = (parts: Files[]): Files => Object.assign({}, ...parts) as Files;

/** Honest imports only: each layer uses what stands below it, by the front door. */
const HONEST: Files = {
  'packages/protocol/index.ts': "import { made } from 'zod';\n\nexport const shape = made;\n",
  'packages/tokens/index.ts': 'export const color = 1;\n',
  'packages/db/index.ts':
    "import { made } from 'pg';\nimport { shape } from '@app/protocol';\n\nexport const db = [made, shape];\n",
  'packages/memory/index.ts': "export { remember } from './application/remember.ts';\n",
  'packages/memory/domain/fact.ts': "import { made } from 'zod';\n\nexport const fact = made;\n",
  'packages/memory/application/remember.ts':
    "import { db } from '@app/db';\nimport { fact } from '../domain/fact.ts';\n\nexport const remember = [db, fact];\n",
  'packages/memory/adapters/store.ts': "import { fact } from '../domain/fact.ts';\n\nexport const store = fact;\n",
  'packages/testkit/index.ts': "import { made } from 'pg';\n\nexport const fake = made;\n",
  'packages/registry/index.ts':
    "import { tasks } from '@app/tasks';\nimport { docs } from '@app/docs';\n\nexport const blocks = [tasks, docs];\n",
  'packages/blocks/tasks/manifest.ts': "import { add } from './application/add.ts';\n\nexport const tasks = add;\n",
  'packages/blocks/tasks/domain/task.ts': 'export const task = 1;\n',
  'packages/blocks/tasks/application/add.ts':
    "import { remember } from '@app/memory';\nimport { task } from '../domain/task.ts';\n\nexport const add = [remember, task];\n",
  'packages/blocks/tasks/web/index.tsx':
    "import { made } from 'react';\nimport { color } from '@app/tokens';\n\nexport const Page = [made, color];\n",
  'packages/blocks/docs/manifest.ts': 'export const docs = 1;\n',
  'packages/blocks/docs/web/index.tsx': 'export const Page = 1;\n',
  'services/gateway/src/main.ts':
    "import { remember } from '@app/memory';\nimport { blocks } from '@app/registry';\n\nexport const main = [remember, blocks];\n",
  'apps/web/src/main.tsx':
    "import { Page } from '../../../packages/blocks/tasks/web/index.tsx';\n\nexport const main = Page;\n",
  'products/sales.ts':
    "import { tasks } from '../packages/blocks/tasks/manifest.ts';\n\nexport const sales = [tasks];\n",
};

export const layered = (more: Files = {}): Repo => {
  const repo = new Repo(
    all([
      ...OURS.map((name) => manifest(`packages/${name}`)),
      ...BLOCKS.map((name) => manifest(`packages/blocks/${name}`)),
      ...THEIRS.map((name) => theirs(name)),
      theirs('react-chart', "import { made } from 'react';\n\nexport const chart = made;\n"),
      { 'node_modules/react/jsx-runtime.js': 'export const jsx = 1;\nexport const jsxs = 1;\n' },
      HONEST,
      more,
    ]),
  );
  for (const name of OURS) repo.link(`node_modules/@app/${name}`, `../../packages/${name}`);
  for (const name of BLOCKS) repo.link(`node_modules/@app/${name}`, `../../packages/blocks/${name}`);
  return repo.take('build/rules/layers.cjs', 'tsconfig.json');
};
