// COD-13: no unused files, exports or packages. Only packages/protocol may hold what nobody uses yet.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { describe, expect, it } from 'vitest';
import { type Files, greenRepo, json, prints, type Repo, type Said, under } from './help.ts';

const manifest = (name: string, dependencies: Files = {}): string =>
  json({ name: `@app/${name}`, private: true, type: 'module', exports: { '.': './index.ts' }, dependencies });
const HONEST: Files = {
  'packages/memory/package.json': manifest('memory', { zod: 'catalog:server' }),
  'packages/memory/index.ts': "export { remember } from './domain/remember.ts';\n",
  'packages/memory/domain/remember.ts': "import { made } from 'zod';\n\nexport const remember = made;\n",
  'packages/protocol/package.json': manifest('protocol'),
  'packages/protocol/index.ts': 'export const shape = 1;\n',
  'packages/blocks/tasks/package.json': manifest('tasks', { '@app/memory': 'workspace:*' }).replace(
    'index.ts',
    'manifest.ts',
  ),
  'packages/blocks/tasks/manifest.ts': "export { add } from './application/add.ts';\n",
  'packages/blocks/tasks/application/add.ts':
    "import { remember } from '@app/memory';\n\nexport const add = remember;\n",
  'services/gateway/package.json': manifest('gateway', { '@app/tasks': 'workspace:*' }),
  'services/gateway/index.ts': "import { add } from '@app/tasks';\n\nprocess.stdout.write(String(add));\n",
  'node_modules/zod/package.json': json({ name: 'zod', version: '4.6.7', main: 'index.js' }),
  'node_modules/zod/index.js': 'exports.made = 1;\n',
};
const honest = (more: Files = {}): Repo =>
  greenRepo()
    .write({ ...HONEST, ...more })
    .link('node_modules/@app/memory', '../../packages/memory')
    .link('node_modules/@app/tasks', '../../packages/blocks/tasks');
/** knip, exactly as the gate runs it. */
const unused = (more: Files = {}): Said =>
  honest(more).bin('knip', '--config', 'build/rules/knip.json', '--no-progress');
const expectNamed = (said: Said, kind: string, ...names: string[]): void => {
  expect(said.out).toContain(kind);
  for (const name of names) expect(said.out).toContain(name);
  expect(said.ok).toBe(false);
};

describe('COD-13', () => {
  it('passes when everything is used', () => {
    const said = unused();
    expect(said.out).not.toContain('Unused');
    expect(said.ok).toBe(true);
  });
  it.each([
    'packages/memory/domain/old.ts',
    'packages/blocks/tasks/application/old.ts',
    'services/gateway/src/old.ts',
    'tools/small/old.ts',
  ])('finds a file that nobody uses: %s', (path) => {
    expectNamed(unused({ [path]: 'export const old = 1;\n' }), 'Unused files', path);
  });
  it('finds an export that nobody uses', () => {
    const path = 'packages/memory/domain/remember.ts';
    expectNamed(
      unused({ [path]: `${HONEST[path]}export const forgotten = 2;\n` }),
      'Unused exports',
      'forgotten',
      path,
    );
  });
  it('finds a type that nobody uses', () => {
    const path = 'packages/memory/domain/remember.ts';
    expectNamed(
      unused({ [path]: `${HONEST[path]}export type Forgotten = 2;\n` }),
      'Unused exported types',
      'Forgotten',
    );
  });
  it('finds a package that nobody uses', () => {
    const path = 'packages/memory/package.json';
    const more = { [path]: manifest('memory', { zod: 'catalog:server', lodash: 'catalog:server' }) };
    expectNamed(unused(more), 'Unused dependencies', 'lodash', path);
  });
  it('lets only packages/protocol hold what nobody uses yet', () => {
    expect(unused({ 'packages/protocol/later.ts': 'export const later = 1;\n' }).ok).toBe(true);
  });

  it('is part of pnpm gate, with cargo shear for the crates', () => {
    const shear = `process.argv[2] === 'shear' ? (() => { ${prints('unused dependency: planted-crate', 1)} })() : 0;`;
    const repo = greenRepo().write({ 'tools/small/old.ts': 'export const old = 1;\n' }).fake('cargo', shear);
    const { out } = repo.gate();
    expect(under('unused', out)).toContain('tools/small/old.ts');
    expect(under('unused crates', out)).toContain('planted-crate');
  });
});
