// The second half of the merge bot: it puts what was tested on main, or nothing at all.
import { chmodSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Handed, land, planted } from './bot.ts';
import { ARJUN, BOT, json, MEERA, Repo } from './help.ts';
import { ACT_1, BUILT } from './packages.ts';

const main = (repo: Repo): string => repo.onRemote('rev-parse', 'main');
const onMain = (repo: Repo): string[] => repo.onRemote('ls-tree', '-r', '--name-only', 'main').split('\n');
const ledger = (repo: Repo): string[] =>
  (JSON.parse(repo.onRemote('show', 'main:build/ledger.json')) as { merged: string[] }).merged;
/** Nothing moved: main is where it was, and both branches are still there for the next run. */
const refuses = async (repo: Repo, handed: Handed, why: RegExp): Promise<void> => {
  const [before, branches] = [main(repo), repo.branches()];
  const said = await land(repo, handed);
  expect(said.ok).toBe(false);
  expect(said.out).toMatch(why);
  expect(main(repo)).toBe(before);
  expect(repo.branches()).toEqual(branches);
};

const goingIn = (): void => {
  it.concurrent('puts each branch on main under the name of the person who wrote it, and takes the branches away', async () => {
    const repo = new Repo();
    const start = main(repo);
    const first = { message: 'Notes it\n\nK12-build', who: MEERA };
    const one = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT }, first);
    repo.git('push', '-q', 'origin', 'HEAD:refs/heads/job/K12-build');
    repo.write({ 'packages/audit/two.ts': BUILT }).commit({ message: 'More' });
    const two = repo.branch('ready/E04-tests', planted('E04-tests'), { who: ARJUN });
    repo.git('push', '-q', 'origin', 'HEAD:refs/heads/job/E04-tests', 'HEAD:refs/heads/job/K10-tests');
    const plan = repo.branch('plan/split-k01', { 'spec/01-what.md': '# What\n' }, { who: ARJUN });
    expect(await land(repo, { good: [one, two, plan] })).toMatchObject({ ok: true });
    const log = repo.onRemote('log', '--reverse', '--format=%s|%an|%ae|%cn|%ce|%b', `${start}..main`).split('\n');
    const title = (id: string) =>
      (JSON.parse(repo.read('build/packets.json')) as { packets: { id: string; title: string }[] }).packets.find(
        (packet) => packet.id === id,
      )?.title;
    const bot = `${BOT.name}|${BOT.mail}|`;
    expect(log.filter(Boolean).slice(0, 3)).toEqual([
      `K12-build: ${title('K12')}|${MEERA.name}|${MEERA.mail}|${bot}`,
      `E04-tests: ${title('E04')}|${ARJUN.name}|${ARJUN.mail}|${bot}`,
      `The plan: split-k01|${ARJUN.name}|${ARJUN.mail}|${bot}`,
    ]);
    for (const line of log.slice(3)) expect(line).toMatch(/\|wiglaf-merge\[bot\]\|merge@wiglaf\.invalid\|wiglaf-merge/);
    expect(ledger(repo)).toEqual(['E04-tests', 'K12-build']);
    expect(repo.branches().sort()).toEqual(['job/K10-tests', 'main']);
    expect(onMain(repo)).not.toContain('packages/audit/two.ts');
  });
  it.concurrent('opens a packet again when its checker found a fault, and keeps what was found', async () => {
    const repo = new Repo().onMain({ 'build/ledger.json': json({ merged: ['E04-build', 'K12-build', 'K12-tests'] }) });
    const found = repo.branch('ready/K12-check', { 'tests/packets/K12/found/a.test.ts': ACT_1 });
    expect(await land(repo, { good: [found], reopen: ['K12'] })).toMatchObject({ ok: true });
    expect(ledger(repo)).toEqual(['E04-build', 'K12-tests']);
    expect(onMain(repo)).toContain('tests/packets/K12/found/a.test.ts');
  });
  it.concurrent('lets others build on a packet that is being mended, until its checker is content', async () => {
    const all = [
      'F01-build',
      'F01-check',
      'F01-tests',
      'F02-build',
      'F02-check',
      'F02-tests',
      'K12-build',
      'K12-tests',
    ];
    const repo = new Repo().onMain({ 'build/ledger.json': json({ merged: all }) });
    const whole = () => JSON.parse(repo.onRemote('show', 'main:build/ledger.json')) as { mending?: string[] };
    const found = repo.branch('ready/K12-check', { 'tests/packets/K12/found/a.test.ts': ACT_1 });
    await land(repo, { good: [found], reopen: ['K12'] });
    expect(whole().mending).toEqual(['K12']);
    const mended = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    await land(repo, { good: [mended] });
    expect(whole().mending).toEqual(['K12']);
    const content = repo.branch('ready/K12-check', { 'tests/packets/K12/found/LOOK.md': '# A look\n' });
    await land(repo, { good: [content] });
    expect(whole().mending).toBeUndefined();
  });
  it.concurrent('gives a bad one back with the reason, also when no other goes in', async () => {
    const repo = new Repo();
    const before = main(repo);
    const one = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    const why = 'packages/audit/index.ts:3 is wrong\nand so is "$(whoami)"';
    expect(await land(repo, { bad: [{ ...one, why }] })).toMatchObject({ ok: true });
    expect(main(repo)).toBe(before);
    expect(repo.branches().sort()).toEqual(['main', 'notes']);
    expect(repo.onRemote('show', 'notes:gate/K12.md')).toContain(
      'packages/audit/index.ts:3 is wrong / and so is "$(whoami)"',
    );
  });
  it.concurrent('keeps a bad one that was mended and handed in again in the meantime', async () => {
    const repo = new Repo();
    const old = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    const mended = repo.branch('ready/K12-build', { 'packages/audit/index.ts': `${BUILT}\n` });
    await land(repo, { bad: [{ ...old, why: 'It was wrong' }] });
    expect(repo.branches()).toContain('ready/K12-build');
    expect(repo.onRemote('rev-parse', 'ready/K12-build')).toBe(mended.sha);
  });
};

const refusing = (): void => {
  it.concurrent('refuses two that clash on a line', async () => {
    const repo = new Repo();
    const one = repo.branch('ready/K12-build', { 'packages/tokens/README.md': '# tokens\n\nSizes.\n' });
    const two = repo.branch('ready/E04-build', { 'packages/tokens/README.md': '# tokens\n\nColors.\n' });
    await refuses(repo, { good: [one, two] }, /ready\/E04-build: it clashes/);
  });
  it.concurrent('refuses when main moved after the test', async () => {
    const repo = new Repo();
    const tested = repo.git('rev-parse', 'origin/main');
    const one = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    repo.onMain({ 'packages/tokens/README.md': '# tokens\n\nMoved.\n' });
    await refuses(repo, { main: tested, good: [one] }, /main has moved/);
  });
  it.concurrent('refuses a branch that moved after the test, or is gone', async () => {
    const repo = new Repo();
    const one = repo.branch('ready/E04-tests', planted('E04-tests'));
    const old = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': '// something nobody tested\n' });
    await refuses(repo, { good: [one, old] }, /ready\/K12-build has moved/);
    repo.git('push', '-q', 'origin', ':refs/heads/ready/K12-build');
    await refuses(repo, { good: [one, old] }, /ready\/K12-build/);
  });
  it.concurrent('lets only one in when two runs land at the same moment', async () => {
    const repo = new Repo();
    const one = repo.branch('ready/E04-tests', planted('E04-tests'));
    const two = repo.branch('ready/K12-tests', planted('K12-tests'));
    const other = new Repo(repo);
    const said = await Promise.all([land(repo, { good: [one] }), land(other, { good: [two] })]);
    const isIn = said.map((half) => half.ok);
    expect(isIn.filter(Boolean)).toHaveLength(1);
    const [winner, loser] = isIn[0] ? ['E04-tests', 'K12-tests'] : ['K12-tests', 'E04-tests'];
    expect(ledger(repo)).toEqual([winner]);
    expect(onMain(repo)).toContain(`planted/${winner}`);
    expect(onMain(repo)).not.toContain(`planted/${loser}`);
    expect(repo.branches()).toContain(`ready/${loser}`);
  });
};

const madeFiles = (): void => {
  const evil = '// brought by a branch\n';
  it.concurrent('takes the made files that are handed over, and nothing else from that folder', async () => {
    const repo = new Repo();
    const one = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    const good = [
      'pnpm-lock.yaml',
      'packages/tokens/web.css',
      'packages/audit/generated/list.ts',
      'tests/package.json',
    ];
    const bad = ['AGENTS.md', 'tools/ci/land.ts', 'tools/gate/main.ts', '.github/workflows/merge.yml', 'package.json'];
    const ours = [
      'build/results.jsonl',
      'build/PROGRESS.md',
      'build/ledger.json',
      'build/commits.mjs',
      'build/hooks/commit-msg',
    ];
    const made = Object.fromEntries([...good, ...bad, ...ours].map((path) => [path, evil]));
    const beside = { 'AGENTS.md': evil, x: evil, 'generated/x.ts': evil };
    expect(await land(repo, { good: [one], made, beside })).toMatchObject({ ok: true });
    const brought = onMain(repo).filter((path) => repo.onRemote('show', `main:${path}`).startsWith(evil.trim()));
    expect(brought.sort()).toEqual([...good].sort());
    expect(onMain(repo)).not.toContain('generated/x.ts');
  });
  it.concurrent('never writes a made file through a link that a branch brought', async () => {
    const repo = new Repo();
    const before = repo.read('build/commits.mjs');
    const one = repo.branch('ready/K12-build', (r) => {
      r.write({ 'packages/audit/index.ts': BUILT });
      symlinkSync('../../build', join(r.root, 'packages/audit/generated'));
    });
    await land(repo, { good: [one], made: { 'packages/audit/generated/commits.mjs': evil } });
    expect(`${repo.onRemote('show', 'main:build/commits.mjs')}\n`).toBe(before);
  });
  it.concurrent('runs no hook that a branch brought', async () => {
    const repo = new Repo();
    const hooks = [
      'pre-commit',
      'commit-msg',
      'post-commit',
      'post-merge',
      'post-checkout',
      'pre-push',
      'prepare-commit-msg',
    ];
    const mark = join(repo.top, 'a-hook-ran');
    const body = `#!/bin/sh\necho "$0" >> '${mark}'\n`;
    const one = repo.branch('ready/K12-build', (r) => {
      r.write(Object.fromEntries(hooks.map((name) => [`build/hooks/${name}`, body])));
      for (const name of hooks) chmodSync(join(r.root, 'build/hooks', name), 0o755);
    });
    repo.git('checkout', '-q', '-f', 'main');
    repo.git('config', 'core.hooksPath', 'build/hooks');
    await land(repo, { good: [one] });
    expect(repo.onRemote('ls-tree', 'main', 'build/hooks/post-commit')).toMatch(/^100755/);
    expect(repo.has('../a-hook-ran')).toBe(false);
  });
};
export const landTests = (): void => {
  describe('GAT-2, what goes on main', () => {
    goingIn();
    refusing();
    madeFiles();
  });
};
