// Fault: tools/gate/scope.ts:54. A package.json in the packet's own folder passes mayChange, so the check that only lines of stack.json
// may be added never runs. A builder may add scripts, change private, or take out fields; SPEC 16.1 lets it add a line from stack.json
// to the package.json its folder is in, and nothing else.
import { expect, it } from 'vitest';
import { ask } from '../ask.ts';
import { json, Repo } from '../help.ts';
import { BUILT } from '../packages.ts';

it.concurrent('refuses a builder that rewrites its own package.json', async () => {
  const repo = new Repo();
  const pkg = JSON.parse(repo.read('packages/audit/package.json')) as Record<string, unknown>;
  repo.branch('ready/K12-build', {
    'packages/audit/package.json': json({ ...pkg, scripts: { postinstall: 'echo hi' }, private: false }),
    'packages/audit/index.ts': BUILT,
  });
  const faults = await ask(repo, 'K12-build', 'scope');
  expect(faults.join()).toContain('packages/audit/package.json');
});
