// Fault: tools/repo/run.ts:16 and tools/gate/job.ts:47,53,54 read git's list of files without -z. Git writes a name with Hindi letters
// or a newline between quotes and with numbers for letters, so no such file is there, and every check that uses files() passes over it.
import { describe, expect, it } from 'vitest';
import { greenRepo, HERE, Repo } from '../help.ts';

const LIST = { 'build/rules/ignores.json': '{ "most": 0, "places": [] }\n' };
const HIDDEN = '// @ts-ignore\nexport const a: string = 1;\n';

describe('a file with an odd name', () => {
  it.each([
    ['spaces', 'packages/memory/two words.ts'],
    ['Hindi letters', 'packages/memory/domain/हिन्दी.ts'],
    ['a folder in Hindi', 'packages/हिन्दी/domain/rule.ts'],
    ['a newline', 'packages/memory/two\nlines.ts'],
  ])('is looked at by check:ignores, with %s', (_, path) => {
    expect(new Repo({ ...LIST, [path]: HIDDEN }).tool('ignores').ok).toBe(false);
  });
  it('is looked at by check:stack, in a folder in Hindi', () => {
    const said = greenRepo().write({ 'services/हिन्दी/Dockerfile': 'FROM node:1.2.3\n' }).tool('stack');
    expect(said.out).toContain('node');
    expect(said.ok).toBe(false);
  });
  it('belongs to the packet whose folder it is in', () => {
    const repo = new Repo().take(
      'build/packets.json',
      'build/rules/made.txt',
      'SPEC.md',
      'packages/billing/plans.json',
    );
    repo.take('design/screens.json', 'design/motion.json', 'design/parts.json').commit('Main');
    repo.git('update-ref', 'refs/remotes/origin/main', 'main');
    repo.write({ 'packages/model-router/domain/हिन्दी.ts': 'export const a = 1;\n' }).commit('Work of K05');
    const ask = `const { findJob } = await import('${HERE}/tools/gate/job.ts');
      const { scopeFaults } = await import('${HERE}/tools/gate/scope.ts');
      console.log(JSON.stringify(scopeFaults(findJob('K05-build'))));`;
    expect(repo.program('node', '--input-type=module', '-e', ask)).toEqual({ ok: true, out: '[]\n' });
  });
});
