// Fault: tools/ci/group.ts:75. The bot runs the tests of the built packets with --changed, and Vitest only follows imports. A test that reads
// a file, or starts a program, isn't reached. Most tests of F01, F05 and F19 are like that: they start tools/repo and tools/ci as programs.
// So a green branch breaks another packet's test, and main is red until the night.
import { expect, it } from 'vitest';
import { quickRepo, together } from '../bot.ts';
import { json } from '../help.ts';
import { BUILT } from '../packages.ts';

const READS = `import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('finds the width', () => {
  expect(readFileSync('packages/tokens/index.ts', 'utf8')).toContain('wide');
});
`;
it('a branch that breaks the test of a built packet stays out, also when that test only reads the file', async () => {
  const repo = quickRepo({
    'tests/packets/K12/ACT-1.test.ts': READS,
    'packages/audit/index.ts': BUILT,
    'build/ledger.json': json({ merged: ['K12-build', 'K12-tests'] }),
  });
  // The bot runs pnpm gen before its tests. Keep the made manifest from looking like a change,
  // since a changed tests/package.json makes Vitest run every test and hides the fault.
  await repo.node(['tools/gen/main.ts']);
  repo.commit({ message: 'Came in before' });
  repo.git('push', '-q', 'origin', 'main');
  repo.branch('ready/F05-build', { 'packages/tokens/index.ts': 'export const gap = 4;\n' });
  const { group } = await together(repo);
  expect(group.good).toEqual([]);
});
