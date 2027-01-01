// What an agent sees of the merge bot: node build/next.mjs done, and wait.
import { describe, expect, it } from 'vitest';
import { land } from './bot.ts';
import { json, Repo } from './help.ts';
import { ACT_1 } from './packages.ts';

const JOB = 'F01-tests';
const next = (repo: Repo, ...args: string[]) => repo.node(['build/next.mjs', ...args]);
/** A job that's taken, with one commit of work on it. */
const atWork = async (): Promise<Repo> => {
  const repo = new Repo();
  expect(await next(repo, 'take', JOB)).toMatchObject({ ok: true });
  repo.write({ 'tests/packets/F01/a.test.ts': ACT_1 }).commit({ message: 'A test\n\nF01-tests' });
  return repo;
};
const shaOf = (repo: Repo, branch: string): string => repo.onRemote('rev-parse', `refs/heads/${branch}`);
/** The bot works in a folder of its own. */
const comesBack = async (repo: Repo, why: string): Promise<void> => {
  const ready = { name: `ready/${JOB}`, sha: shaOf(repo, `ready/${JOB}`) };
  expect(await land(new Repo(repo), { bad: [{ ...ready, why }] })).toMatchObject({ ok: true });
};

const handingIn = (): void => {
  it.concurrent('puts the work on ready/<job>, and keeps job/<job> as the lock', async () => {
    const repo = await atWork();
    expect(await next(repo, 'done', JOB)).toMatchObject({ ok: true });
    const head = repo.git('rev-parse', 'HEAD');
    expect([shaOf(repo, `ready/${JOB}`), shaOf(repo, `job/${JOB}`)]).toEqual([head, head]);
  });
  it.concurrent('refuses while something is not committed', async () => {
    const repo = await atWork();
    repo.write({ 'tests/packets/F01/a.test.ts': `${ACT_1}\n` });
    expect(await next(repo, 'done', JOB)).toEqual({ ok: false, out: expect.stringContaining('not committed') });
    expect(repo.branches()).not.toContain(`ready/${JOB}`);
  });
  it.concurrent('puts back what pnpm gen made, which is never a part of the job', async () => {
    const repo = await atWork();
    repo.write({ 'build/ledger.json': json({ merged: ['K99-build'] }) });
    expect(await next(repo, 'done', JOB)).toMatchObject({ ok: true });
    expect(repo.git('status', '--porcelain')).toBe('');
  });
  it.concurrent('refuses when nothing changed, on another branch, and for a job that is not there', async () => {
    const repo = new Repo();
    await next(repo, 'take', JOB);
    expect(await next(repo, 'done', JOB)).toEqual({ ok: false, out: expect.stringContaining('Nothing has changed') });
    expect(await next(repo, 'done', 'F99-tests')).toEqual({ ok: false, out: expect.stringContaining('no job F99') });
    repo.git('checkout', '-q', 'main');
    expect(await next(repo, 'done', JOB)).toEqual({ ok: false, out: expect.stringContaining(`not on job/${JOB}`) });
    expect(repo.branches().filter((name) => name.startsWith('ready/'))).toEqual([]);
  });
  it.concurrent('takes it again after it came back and was mended', async () => {
    const repo = await atWork();
    await next(repo, 'done', JOB);
    await comesBack(repo, 'It was wrong');
    repo.write({ 'tests/packets/F01/b.test.ts': ACT_1 }).commit({ message: 'Mended\n\nF01-tests' });
    expect(await next(repo, 'done', JOB)).toMatchObject({ ok: true });
    expect(shaOf(repo, `ready/${JOB}`)).toBe(repo.git('rev-parse', 'HEAD'));
  });
};
const waiting = (): void => {
  it.concurrent('says that it is merged', async () => {
    const repo = await atWork();
    await next(repo, 'done', JOB);
    const good = [{ name: `ready/${JOB}`, sha: repo.git('rev-parse', 'HEAD') }];
    expect(await land(new Repo(repo), { good })).toMatchObject({ ok: true });
    expect(await next(repo, 'wait', JOB)).toEqual({ ok: true, out: expect.stringContaining(`${JOB} is merged`) });
  });
  it.concurrent('comes back with the reason, the newest one', async () => {
    const repo = await atWork();
    for (const why of ['The first reason', 'The second reason']) {
      expect(await next(repo, 'done', JOB)).toMatchObject({ ok: true });
      await comesBack(repo, why);
    }
    const said = await next(repo, 'wait', JOB);
    expect(said).toEqual({ ok: false, out: expect.stringContaining('The second reason') });
    expect(said.out).not.toContain('The first reason');
  });
  it.concurrent('says that it is merged when that happens while it looks', async () => {
    const repo = await atWork();
    await next(repo, 'done', JOB);
    const bot = new Repo(repo);
    bot.backToMain().write({ 'build/ledger.json': json({ merged: [JOB] }) });
    bot.commit({ message: 'The ledger' });
    // The bot is done exactly between the two questions that wait asks: where main is, and if the branch is still there.
    repo.fake(
      'git',
      `const { spawnSync } = require('node:child_process');
const env = { ...process.env, PATH: process.env.PATH.split(':').slice(1).join(':') };
const args = process.argv.slice(2);
if (args[0] === 'ls-remote' && args.join(' ').includes('ready/'))
  spawnSync('git', ['push', '-q', 'origin', 'HEAD:main', ':ready/${JOB}'], { cwd: '${bot.root}', env });
process.exitCode = spawnSync('git', args, { stdio: 'inherit', env }).status;`,
    );
    expect(await next(repo, 'wait', JOB)).toEqual({ ok: true, out: expect.stringContaining(`${JOB} is merged`) });
  });
  it.concurrent('does not tell a checker to mend it when the check is in and the packet is open again', async () => {
    const repo = new Repo().onMain({ 'build/ledger.json': json({ merged: ['K12-build', 'K12-tests'] }) });
    const found = repo.branch('ready/K12-check', { 'tests/packets/K12/found/a.test.ts': ACT_1 });
    expect(await land(repo, { good: [found], reopen: ['K12'] })).toMatchObject({ ok: true });
    expect((await next(repo, 'wait', 'K12-check')).out).not.toContain('came back');
  });
};
export const handInTests = (): void => {
  describe('GAT-2, handing it in', () => {
    handingIn();
    waiting();
  });
};
