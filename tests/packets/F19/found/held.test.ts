// What held, so that it can be tried again. LOOK.md has a line for each.
import { chmodSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ask } from '../ask.ts';
import { land, landWhatIsThere, planted, quickRepo, together } from '../bot.ts';
import { Repo } from '../help.ts';
import { BUILT } from '../packages.ts';

const CLAUDE = { name: 'Claude', mail: 'someone@example.com' };

describe('what a job may change', () => {
  it.concurrent('sees a foreign file with a Hindi name, or with a new line in it', async () => {
    const repo = new Repo();
    repo.branch('ready/K12-build', { 'packages/tokens/रंग.ts': BUILT, 'packages/tokens/a\nb.ts': BUILT });
    const faults = (await ask(repo, 'K12-build', 'scope')).join();
    expect(faults).toContain('रंग.ts');
    expect(faults).toContain('a\nb.ts');
  });
  it.concurrent('sees a merge that throws away what others brought to main', async () => {
    const repo = new Repo();
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    repo.onMain({ 'packages/tokens/index.ts': 'export const gap = 5;\n' });
    repo.git('checkout', '-q', 'ready/K12-build');
    repo.git('merge', '-q', '-s', 'ours', '--no-edit', 'origin/main');
    expect((await ask(repo, 'K12-build', 'scope')).join()).toContain('packages/tokens/index.ts');
  });
});

describe('the bot', () => {
  it.concurrent('puts right what it left when it was killed between the push and taking the branch away', async () => {
    const repo = quickRepo();
    const one = repo.branch('ready/K12-tests', planted('K12-tests'));
    await land(repo, { good: [one] });
    const main = repo.onRemote('rev-parse', 'main');
    repo.git('push', '-q', 'origin', `${one.sha}:refs/heads/ready/K12-tests`);
    await together(repo);
    await landWhatIsThere(repo);
    expect(repo.onRemote('rev-parse', 'main')).toBe(main);
    expect(repo.branches()).not.toContain('ready/K12-tests');
    repo.git('branch', 'job/K12-tests', one.sha);
    expect(await repo.node(['build/next.mjs', 'wait', 'K12-tests'])).toMatchObject({ ok: true });
  });
  it.concurrent('leaves everything where it was when the remote takes no push', async () => {
    const repo = quickRepo();
    const one = repo.branch('ready/K12-tests', planted('K12-tests'));
    repo.write({ '../remote.git/hooks/pre-receive': '#!/bin/sh\nexit 1\n' });
    chmodSync(`${repo.remote}/hooks/pre-receive`, 0o755);
    const main = repo.onRemote('rev-parse', 'main');
    expect(await land(repo, { good: [one] })).toMatchObject({ ok: false });
    expect(repo.onRemote('rev-parse', 'main')).toBe(main);
    expect(repo.branches()).toContain('ready/K12-tests');
  });
});

it.concurrent('gives a job to one of three that take it at the same moment', async () => {
  const repo = new Repo();
  const all = [repo, new Repo(repo), new Repo(repo)];
  const said = await Promise.all(all.map((one) => one.node(['build/next.mjs', 'take', 'F01-tests'])));
  expect(said.filter((one) => one.ok)).toHaveLength(1);
});

it.concurrent('the hook sees an AI named by --author, by --trailer and in an old commit that is amended', async () => {
  const repo = new Repo();
  repo.git('config', 'core.hooksPath', 'build/hooks');
  const commit = (...args: string[]) => repo.tryGit(['commit', '-q', '--allow-empty', '-m', 'Notes it', ...args]).ok;
  expect(commit()).toBe(true);
  expect(commit(`--author=${CLAUDE.name} <${CLAUDE.mail}>`)).toBe(false);
  expect(commit('--trailer', 'Co-authored-by: Meera Rao <meera@example.com>')).toBe(false);
  repo.commit({ who: CLAUDE });
  expect(commit('--amend')).toBe(false);
  // Whoever goes past the hook is stopped by the gate.
  expect(await repo.node(['build/commits.mjs', 'range'])).toMatchObject({ ok: false });
});
