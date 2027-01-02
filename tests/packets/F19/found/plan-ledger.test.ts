// Fault: build/plan-branch.mjs:20-22. ledgerAt returns JSON.parse(...).merged without looking at its shape. A plan branch whose
// build/ledger.json is {} makes plan-branch throw a TypeError instead of saying what's wrong; a missing ledger is refused as
// "validate.mjs: " with nothing after it.
import { expect, it } from 'vitest';
import { Repo } from '../help.ts';

it.concurrent('says what is wrong with a ledger that cannot be read', async () => {
  const empty = new Repo();
  empty.branch('plan/tidy', { 'build/ledger.json': '{}\n' });
  const emptySaid = await empty.node(['build/plan-branch.mjs']);
  expect(emptySaid.ok).toBe(false);
  expect(emptySaid.out).not.toMatch(/TypeError/);
  expect(emptySaid.out).toMatch(/ledger\.json/);

  const gone = new Repo();
  gone.branch('plan/tidy', (repo) => repo.remove('build/ledger.json'));
  const goneSaid = await gone.node(['build/plan-branch.mjs']);
  expect(goneSaid.ok).toBe(false);
  expect(goneSaid.out).toMatch(/ledger\.json/);
});
