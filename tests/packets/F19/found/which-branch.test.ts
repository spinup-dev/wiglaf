// Faults: what the gate said, and what it's taken for.
//   tools/ci/git.ts:57      isGreen asks for the commit only. The gate asks for the job in the branch's name, so the same commit can be green as
//                           K12-tests and red, or still running, as K12-build. It goes in as both
//   tools/gate/job.ts:36    ready/K12-build-2 is looked at as K12-build. Then the ledger says that "K12-build-2" is merged, which is no job, and
//                           K12-build is still open. It also gets past the lock
//   tools/ci/land.ts:141    job/<job> is taken away whatever is on it. What was pushed there after handing in is gone from the remote
import { describe, expect, it } from 'vitest';
import { land, planted, quickRepo, together } from '../bot.ts';
import { Repo } from '../help.ts';
import { ACT_1, BUILT } from '../packages.ts';

/** GitHub with two runs for one commit: as K12-tests it's green, as K12-build it's red. The green one is the newest. */
const TWO_RUNS = `const runs = [['ready/K12-tests', 'success'], ['ready/K12-build', 'failure']].map(([head_branch, conclusion]) => ({ head_branch, conclusion }));
const asked = process.argv.slice(2).join(' ');
const isBuild = asked.includes('K12-build');
process.stdout.write(asked.includes('--jq') ? runs[isBuild ? 1 : 0].conclusion : JSON.stringify({ workflow_runs: isBuild ? [runs[1]] : runs }));`;

describe('the name of a branch', () => {
  it.concurrent('counts: a commit that is green as K12-tests is not green as K12-build', async () => {
    const repo = quickRepo();
    const { sha } = repo.branch('ready/K12-tests', planted('K12-tests'));
    repo.git('push', '-q', 'origin', `${sha}:refs/heads/ready/K12-build`);
    repo.fake('gh', TWO_RUNS);
    const { group } = await together(repo);
    expect(group.good.map((one) => one.name)).toEqual(['ready/K12-tests']);
  });
  it.concurrent('has to be a job: the gate refuses K12-build-2', async () => {
    const repo = new Repo().onMain({ 'tests/packets/K12/ACT-1.test.ts': ACT_1 });
    repo.branch('ready/K12-build-2', { 'packages/audit/index.ts': BUILT });
    expect(await repo.gate('K12-build-2')).toMatchObject({ ok: false });
  });
});

it('work that was pushed to job/<job> after handing in stays on the remote', async () => {
  const repo = new Repo();
  const handed = repo.branch('ready/K12-tests', planted('K12-tests'));
  const later = repo.write({ 'planted/later': 'more\n' }).commit({ message: 'More' });
  repo.git('push', '-q', 'origin', 'HEAD:refs/heads/job/K12-tests');
  expect(await land(repo, { good: [handed] })).toMatchObject({ ok: true });
  expect(repo.onRemote('for-each-ref', '--contains', later)).not.toBe('');
});
