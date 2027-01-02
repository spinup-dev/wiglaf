// Fault: build/ledger.mjs:10 and :22. The name is split on '-', so "merged K12-build-2" is taken for K12-build and written to the ledger as
// a job of its own. The gate refuses K12-build-2; the ledger takes it, and the night then breaks on findJob("K12-build-2").
import { expect, it } from 'vitest';
import { Repo } from '../help.ts';

it.concurrent('refuses a job name that only begins with a real one', async () => {
  const repo = new Repo();
  const said = await repo.node(['build/ledger.mjs', 'merged', 'K12-build-2']);
  expect(said.ok).toBe(false);
  expect(repo.read('build/ledger.json')).not.toContain('K12-build-2');
});
