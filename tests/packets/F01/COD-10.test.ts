// COD-10: imports go inward and down only. Each rule of build/rules/layers.cjs has its planted fault here.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERE } from './help.ts';
import { layered } from './layers.ts';

type Plant = [rule: string, file: string, body: string];
const PLANTS: Plant[] = [
  [
    'no-circles',
    'packages/memory/domain/fact.ts',
    "import { other } from './other.ts';\n\nexport const fact = other;\n",
  ],
  [
    'blocks-not-sideways',
    'packages/blocks/tasks/application/add.ts',
    "import { docs } from '@app/docs';\n\nexport const add = docs;\n",
  ],
  [
    'packages-not-up',
    'packages/memory/domain/fact.ts',
    "import { tasks } from '@app/tasks';\n\nexport const fact = tasks;\n",
  ],
  [
    'blocks-not-up',
    'packages/blocks/docs/manifest.ts',
    "import { sales } from '../../../products/sales.ts';\n\nexport const docs = sales;\n",
  ],
  [
    'services-not-apps',
    'services/gateway/src/main.ts',
    "import { main as web } from '../../../apps/web/src/main.tsx';\n\nexport const main = web;\n",
  ],
  [
    'foundation-stays-low',
    'packages/tokens/index.ts',
    "import { fake } from '@app/testkit';\n\nexport const color = fake;\n",
  ],
  [
    'front-door-only',
    'services/gateway/src/main.ts',
    "import { fact } from '@app/memory/domain/fact.ts';\n\nexport const main = fact;\n",
  ],
  [
    'domain-is-pure',
    'packages/memory/domain/fact.ts',
    "import { store } from '../adapters/store.ts';\n\nexport const fact = store;\n",
  ],
  [
    'domain-no-packages',
    'packages/memory/domain/fact.ts',
    "import { made } from 'lodash';\n\nexport const fact = made;\n",
  ],
  [
    'application-no-adapters',
    'packages/memory/application/remember.ts',
    "import { store } from '../adapters/store.ts';\n\nexport const remember = store;\n",
  ],
  [
    'adapters-not-up',
    'packages/memory/adapters/store.ts',
    "import { remember } from '../application/remember.ts';\n\nexport const store = remember;\n",
  ],
  [
    'no-react-on-the-server',
    'packages/blocks/tasks/application/add.ts',
    "import { made } from 'react';\n\nexport const add = made;\n",
  ],
  [
    'only-db-opens-postgres',
    'services/gateway/src/main.ts',
    "import { made } from 'pg';\n\nexport const main = made;\n",
  ],
];
const OTHER = {
  'packages/memory/domain/other.ts': "import { fact } from './fact.ts';\n\nexport const other = fact;\n",
};

describe('COD-10', () => {
  it('passes when every import goes inward and down', () => {
    expect(layered().tool('layers')).toEqual({ ok: true, out: 'Every import goes the right way.\n' });
  });
  it('has a planted fault for each rule of layers.cjs', () => {
    const { forbidden } = createRequire(import.meta.url)(join(HERE, 'build/rules/layers.cjs')) as {
      forbidden: { name: string; severity: string }[];
    };
    expect(PLANTS.map(([rule]) => rule).sort()).toEqual(forbidden.map((rule) => rule.name).sort());
    expect(forbidden.filter((rule) => rule.severity !== 'error')).toEqual([]);
  });
  it.each(PLANTS)('%s', (rule, file, body) => {
    const said = layered({ ...(rule === 'no-circles' ? OTHER : {}), [file]: body }).tool('layers');
    expect(said.out).toContain(`- ${rule}: ${file} imports `);
    expect(said.ok).toBe(false);
  });

  it.each([
    [
      'a part of node, in a rule',
      'domain-no-packages',
      "import { readFileSync } from 'node:fs';\n\nexport const fact = readFileSync;\n",
    ],
    [
      'only a type',
      'domain-is-pure',
      "import type { store } from '../adapters/store.ts';\n\nexport type Fact = typeof store;\n",
    ],
    ['passed on', 'domain-is-pure', "export { store as fact } from '../adapters/store.ts';\n"],
    ['later, while it runs', 'domain-is-pure', "export const fact = () => import('../adapters/store.ts');\n"],
  ])('finds an import of %s', (_, rule, body) => {
    const said = layered({ 'packages/memory/domain/fact.ts': body }).tool('layers');
    expect(said.out).toContain(`- ${rule}: packages/memory/domain/fact.ts imports `);
  });
  it('looks into the files of products/ too, which has no folders', () => {
    const said = layered({ 'products/sales.ts': "import { made } from 'pg';\n\nexport const sales = made;\n" }).tool(
      'layers',
    );
    expect(said.out).toContain('only-db-opens-postgres: products/sales.ts imports ');
  });
  it.each(['distribute', 'regenerated'])('looks into a file that is called %s.ts', (name) => {
    const file = `packages/memory/domain/${name}.ts`;
    const said = layered({ [file]: "import { store } from '../adapters/store.ts';\n\nexport const a = store;\n" }).tool(
      'layers',
    );
    expect(said.out).toContain(`domain-is-pure: ${file} imports `);
  });
});
