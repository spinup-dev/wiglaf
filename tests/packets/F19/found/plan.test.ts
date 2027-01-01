// Fault: build/plan-branch.mjs:10. `git diff --name-only` shows a file that was moved by its new name only. So a plan branch may take away any
// file by moving it into spec/ or contracts/, and a shared shape may go by getting another name.
import { describe, expect, it } from 'vitest';
import { Repo } from '../help.ts';
import { ACT_1 } from '../packages.ts';

const TEST = 'tests/packets/K12/ACT-1.test.ts';
const SHAPE = 'contracts/protocol/policy.ts';
const planned = async (change: (repo: Repo) => void): Promise<string> => {
  const repo = new Repo().onMain({ [TEST]: ACT_1 });
  repo.branch('plan/tidy', change);
  // validate.mjs misses the drawings in this small repo, so the answer is always no. What counts is which files it names.
  return (await repo.node(['build/plan-branch.mjs'])).out;
};
describe('a plan branch is refused, with the name of the file', () => {
  it.concurrent('when it takes a test away', async () => {
    expect(await planned((repo) => repo.remove(TEST))).toContain(TEST);
  });
  it.concurrent('when it moves a test into spec/', async () => {
    expect(await planned((repo) => repo.git('mv', TEST, 'spec/old-test.md'))).toContain(TEST);
  });
  it.concurrent('when it takes a shared shape away', async () => {
    expect(await planned((repo) => repo.remove(SHAPE))).toContain(SHAPE);
  });
  it.concurrent('when it gives a shared shape another name', async () => {
    expect(await planned((repo) => repo.git('mv', SHAPE, 'contracts/protocol/policies.ts'))).toContain(SHAPE);
  });
});
