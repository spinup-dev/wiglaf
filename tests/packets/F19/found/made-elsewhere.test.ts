// Fault: tools/gen/main.ts:11 takes any path from a package's gen.ts, and tools/gate/scope.ts:66 lets every made file pass that isn't in a
// commit. tools/ci/land.ts:24 then writes each one whose name has "generated" in it, except under build/. So a builder puts a file into a
// folder that isn't theirs: a workflow, which could ask for the signing key from main, or a test of another packet.
import { expect, it } from 'vitest';
import { landWhatIsThere, together } from '../bot.ts';
import { Repo } from '../help.ts';
import { ACT_1, BUILT } from '../packages.ts';

const FOREIGN = ['.github/workflows/generated.yml', 'tests/packets/K10/generated.test.ts'];
const MAKER = `export const make = (): Record<string, string> => ({
${FOREIGN.map((path) => `  '${path}': '// mine\\n',\n`).join('')}});
`;
it('what a package makes lands in no folder of someone else', async () => {
  const repo = new Repo().onMain({ 'tests/packets/K12/ACT-1.test.ts': ACT_1 });
  repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT, 'packages/audit/gen.ts': MAKER });
  await together(repo);
  await landWhatIsThere(repo);
  const there = repo.onRemote('ls-tree', '-r', '--name-only', 'main').split('\n');
  expect(there.filter((path) => FOREIGN.includes(path))).toEqual([]);
  expect(await repo.gate('K12-build')).toMatchObject({ ok: false });
});
