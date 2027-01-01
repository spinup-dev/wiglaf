// Fault: tools/gate/job.ts:23. In a shallow clone main and the branch have no commit in common. Then baseOf() says HEAD, nothing counts
// as changed, and the gate lets a job change any file. The same base goes to the unit tests, the mutations and the look at the commits.
import { expect, it } from 'vitest';
import { HERE, Repo } from '../help.ts';

const ASK = `const { findJob } = await import('${HERE}/tools/gate/job.ts');
  const { scopeFaults } = await import('${HERE}/tools/gate/scope.ts');
  console.log(JSON.stringify(scopeFaults(findJob('K05-build'))));`;

/** K05 changed a file of F05. */
const planted = (): Repo => {
  const repo = new Repo().take('build/packets.json', 'build/rules/made.txt', 'SPEC.md', 'packages/billing/plans.json');
  repo.take('design/screens.json', 'design/motion.json', 'design/parts.json').commit('Main');
  repo.git('update-ref', 'refs/remotes/origin/main', 'main');
  repo.git('checkout', '-q', '-b', 'job/K05-build');
  return repo.write({ 'packages/tokens/index.ts': 'export const a = 1;\n' }).commit('Work of K05');
};
const scope = (repo: Repo) => repo.program('node', '--input-type=module', '-e', ASK);

it('refuses a file of another packet in a whole clone, also with a detached HEAD', () => {
  const repo = planted();
  expect(scope(repo).out).toContain("packages/tokens/index.ts isn't yours");
  repo.git('checkout', '-q', '--detach');
  expect(scope(repo).out).toContain("packages/tokens/index.ts isn't yours");
});
it('refuses it in a shallow clone too, or says that it has to be made whole first', () => {
  const repo = planted();
  // What `git clone --depth 1 --no-single-branch` leaves: both tips, and nothing below them.
  repo.write({ '.git/shallow': repo.git('rev-parse', 'HEAD', 'origin/main') });
  expect(scope(repo)).not.toEqual({ ok: true, out: '[]\n' });
});
