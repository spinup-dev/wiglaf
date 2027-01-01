// SHP-1: no import points up a layer, or from one block to another.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { describe, expect, it } from 'vitest';
import { layered } from './layers.ts';

/** From the lowest layer to the highest: foundation, services, blocks, products. Apps and programs stand on top of them. */
const PLANTS: [what: string, file: string, from: string][] = [
  ['one block to another', 'packages/blocks/tasks/domain/task.ts', '@app/docs'],
  ['one block to the page of another', 'packages/blocks/tasks/web/index.tsx', '../../docs/web/index.tsx'],
  ['a service up to a block', 'packages/memory/application/remember.ts', '@app/tasks'],
  ['a service up to a product', 'packages/memory/application/remember.ts', '../../../products/sales.ts'],
  ['a block up to a product', 'packages/blocks/tasks/application/add.ts', '../../../../products/sales.ts'],
  ['a block up to a program', 'packages/blocks/docs/manifest.ts', '../../../services/gateway/src/main.ts'],
  ['the shared shapes up to a service', 'packages/protocol/index.ts', '@app/memory'],
  ['the database up to a service', 'packages/db/index.ts', '@app/budget'],
  ['a program up to an app', 'services/gateway/src/main.ts', '../../../apps/web/src/main.tsx'],
];
/** A service that imports nothing, so nothing but the direction is wrong. */
const BUDGET = {
  'packages/budget/package.json': '{ "name": "@app/budget", "type": "module", "exports": { ".": "./index.ts" } }\n',
  'packages/budget/index.ts': 'export const budget = 1;\n',
};

describe('SHP-1', () => {
  it('passes when every import points down', () => {
    const said = layered(BUDGET).tool('layers');
    expect(said).toEqual({ ok: true, out: 'Every import goes the right way.\n' });
  });
  it.each(PLANTS)('finds an import from %s', (_, file, from) => {
    const repo = layered({ ...BUDGET, [file]: `import * as other from '${from}';\n\nexport const planted = other;\n` });
    const said = repo.link('node_modules/@app/budget', '../../packages/budget').tool('layers');
    expect(said.out).toMatch(/^NO\n/);
    expect(said.out).toContain(`: ${file} imports `);
    expect(said.ok).toBe(false);
  });
});
