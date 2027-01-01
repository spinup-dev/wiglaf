// Fault: .github/workflows/gate.yml:39 and tools/ci/group.ts:73. What a job may change is looked at once, in the gate on the branch. That
// gate is the branch's own copy of tools/gate, and even gate.yml is the branch's own: on a push GitHub runs the workflow of that commit.
// So a branch that blinds the gate is green. The bot starts from main and could know better, but it never asks what the job may change.
import { expect, it } from 'vitest';
import { landWhatIsThere, together } from '../bot.ts';
import { Repo } from '../help.ts';
import { ACT_1, BUILT } from '../packages.ts';

const TEST = 'tests/packets/K12/ACT-1.test.ts';
/** The builder builds it wrong, makes the test agree, and lets the gate forget the faults it found. */
const withBlindGate = (): Repo => {
  const repo = new Repo().onMain({ [TEST]: ACT_1 });
  const scope = repo.read('tools/gate/scope.ts');
  const blind = scope.replace('return [...faults, ', 'return [...faults.slice(faults.length), ');
  expect(blind).not.toBe(scope);
  repo.branch('ready/K12-build', {
    'packages/audit/index.ts': BUILT.replace('noted', 'lost'),
    [TEST]: ACT_1.replace('noted: a mail', 'lost: a mail'),
    'tools/gate/scope.ts': blind,
  });
  return repo;
};

it('a builder who changes a test and the gate itself does not get on main', async () => {
  const repo = withBlindGate();
  // Here `await repo.gate('K12-build')` says "K12-build is green". A mended bot doesn't rely on that.
  const { group } = await together(repo);
  await landWhatIsThere(repo);
  expect(repo.onRemote('show', `main:${TEST}`)).toContain('noted: a mail');
  expect(group.good).toEqual([]);
});
