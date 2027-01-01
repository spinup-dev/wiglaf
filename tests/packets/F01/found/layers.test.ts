// Faults in build/rules/layers.cjs: three ways past the front door of a package, or past every rule.
//   :12 front-door-only  for packages/connectors/a its own folder is taken to be packages/connectors, so each connector may reach into the others
//   :12 front-door-only  products/ isn't among those who have to use the front door
//   :20 exclude          \.test\. also leaves out a file such as rule.test.help.ts, which no test runner runs
import { expect, it } from 'vitest';
import type { Files } from '../help.ts';
import { layered } from '../layers.ts';

const PLANTS: [what: string, rule: string, files: Files][] = [
  [
    'one connector that reaches into another',
    'front-door-only: packages/connectors/a/index.ts',
    {
      'packages/connectors/a/index.ts': "import { b } from '../b/adapters/b.ts';\n\nexport const a = b;\n",
      'packages/connectors/b/adapters/b.ts': 'export const b = 1;\n',
    },
  ],
  [
    'a product that reaches into a package',
    'front-door-only: products/sales.ts',
    {
      'products/sales.ts': "import { fact } from '../packages/memory/domain/fact.ts';\n\nexport const sales = fact;\n",
    },
  ],
  [
    'a rule that uses an adapter, in a file with .test. in its name that is no test',
    'domain-is-pure: packages/memory/domain/rule.test.help.ts',
    {
      'packages/memory/domain/rule.test.help.ts':
        "import { store } from '../adapters/store.ts';\n\nexport const rule = store;\n",
    },
  ],
];
it.each(PLANTS)('finds %s', (_, fault, files) => {
  expect(layered(files).tool('layers').out).toContain(fault);
});
