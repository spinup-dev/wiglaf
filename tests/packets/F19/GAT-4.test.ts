// GAT-4: no commit names an AI as its author or co-author, and no pull request does. The hook, the gate and the bot each look.
// already true: build/commits.mjs was written before these tests, so its honest half passes from the start.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { rangeFaults, textFaults } from '../../../build/commits.mjs';
import { land, type Ready, planted as work } from './bot.ts';
import { HERE, MEERA, Repo, type Said } from './help.ts';
import { FAULTS, HONEST, type Planted } from './names.ts';

const ALL = [...FAULTS, ...HONEST];
const titles = (list: Planted[]): [string, Planted][] => list.map((one) => [one.what, one]);

/** A person's own `git commit`, with the hook that `next.mjs take` turns on. */
const commitWithHook = (repo: Repo, { message, author = MEERA, committer = MEERA }: Planted): Said => {
  const file = join(repo.top, 'message.txt');
  writeFileSync(file, message);
  return repo.tryGit(['commit', '-q', '--allow-empty', '-F', file], {
    GIT_AUTHOR_NAME: author.name,
    GIT_AUTHOR_EMAIL: author.mail,
    GIT_COMMITTER_NAME: committer.name,
    GIT_COMMITTER_EMAIL: committer.mail,
  });
};
const byHook = new Map<Planted, Said>();
const byGate = new Map<Planted, string[]>();
beforeAll(async () => {
  const hooked = new Repo();
  hooked.git('config', 'core.hooksPath', 'build/hooks');
  hooked.git('checkout', '-q', '-b', 'job/K12-build');
  for (const one of ALL) byHook.set(one, commitWithHook(hooked, one));
  const repo = new Repo();
  const made = ALL.map((one) => {
    const who = { ...(one.author ? { who: one.author } : {}), committer: one.committer ?? MEERA };
    return { one, sha: repo.commit({ message: one.message, ...who }) };
  });
  const { ok, out } = await repo.node(['build/commits.mjs', 'range']);
  expect(ok).toBe(false);
  const faults = [...out.matchAll(/^- ([0-9a-f]{7,40}): (.+)$/gm)];
  for (const { one, sha } of made)
    byGate.set(
      one,
      faults.filter(([, id = '']) => sha.startsWith(id)).map(([, , why = '']) => why),
    );
});

describe('GAT-4, a commit that names an AI', () => {
  it('has 36 faults planted, and 21 honest ones', () => {
    expect([FAULTS.length, HONEST.length]).toEqual([36, 21]);
  });
  it.each(titles(FAULTS))('is stopped by the hook: %s', (_, one) => {
    expect(byHook.get(one)).toEqual({ ok: false, out: expect.stringMatching(/^NO\. .*\n- .{20,}/) });
  });
  it.each(titles(FAULTS))('is stopped by the gate: %s', (_, one) => {
    expect(byGate.get(one)?.join()).toMatch(/.{20,}/);
  });
  it.each(titles(FAULTS.filter((one) => !one.author && !one.committer)))(
    'is no text for a pull request: %s',
    (_, one) => {
      expect(textFaults(one.message).join()).toMatch(/.{20,}/);
    },
  );
  it.concurrent('stops the whole gate, for a job and for the repo', async () => {
    const repo = new Repo();
    repo.branch(
      'ready/K12-build',
      { 'packages/audit/two.ts': 'export const two = 2;\n' },
      { message: FAULTS[0]?.message ?? '' },
    );
    const { ok, out } = await repo.node(['tools/gate/main.ts'], { GATE_BASE: 'origin/main' });
    expect(ok).toBe(false);
    expect(out).toMatch(/\n {2}commits\n {2}- [0-9a-f]+: .*co-author/);
  });
});

const onMain = (repo: Repo): string => repo.onRemote('log', '--format=%an <%ae> %cn <%ce> %B', 'main');
describe('GAT-4, the bot', () => {
  it.concurrent.each(titles(FAULTS.filter((one) => one.author)))(
    'puts nothing on main under the name of an AI: %s',
    async (_, { author = MEERA }) => {
      const repo = new Repo();
      const before = repo.onRemote('rev-parse', 'main');
      const one = repo.branch('ready/K12-tests', work('K12-tests'), { who: author });
      expect(await land(repo, { good: [one] })).toEqual({ ok: false, out: expect.stringContaining(author.name) });
      expect(repo.onRemote('rev-parse', 'main')).toBe(before);
    },
  );
  it.concurrent('leaves every line and every committer that names an AI outside', async () => {
    const repo = new Repo();
    const jobs = ['K12', 'E04', 'X03', 'K28', 'E07', 'K30', 'K10', 'A05'].flatMap((id) =>
      ['tests', 'build', 'check'].map((kind) => `${id}-${kind}`),
    );
    const rest = FAULTS.filter((one) => !one.author);
    const more = [...jobs, 'K05-tests', 'K05-build', 'K05-check'];
    const good: Ready[] = rest.map(({ message, committer = MEERA }, i) =>
      repo.branch(`ready/${more[i]}`, work(`file-${i}`), { message, who: MEERA, committer }),
    );
    expect(good).toHaveLength(26);
    expect(await land(repo, { good })).toMatchObject({ ok: true });
    expect(repo.onRemote('ls-tree', '--name-only', '-r', 'main', 'planted/').split('\n')).toHaveLength(26);
    expect(onMain(repo)).not.toMatch(/claude|anthropic|codex|copilot|cursor|devin|authored|\u{1F916}/iu);
  });
  it.concurrent('lets every honest person in, and keeps the name', async () => {
    const repo = new Repo();
    // Two of them are stopped before they get here, and have a test of their own below.
    const people = HONEST.flatMap((one) => one.author ?? []).filter((one) => !/Kimi|Ai /.test(one.name));
    const jobs = ['K12', 'E04', 'X03', 'K28', 'E07', 'K30', 'K10', 'A05'];
    const good = people.map((who, i) => repo.branch(`ready/${jobs[i]}-tests`, work(`file-${i}`), { who }));
    expect(await land(repo, { good })).toMatchObject({ ok: true });
    for (const { name, mail } of people) expect(onMain(repo)).toContain(`${name} <${mail}>`);
  });
});

describe('GAT-4, an honest commit', () => {
  it.each(titles(HONEST))('passes the hook, the gate and as a pull request: %s', (_, one) => {
    expect(byHook.get(one)).toMatchObject({ ok: true });
    expect(byGate.get(one)).toEqual([]);
    expect(textFaults(one.message)).toEqual([]);
  });
  it('can be the merge of any packet', async () => {
    const { packets } = (await import('../../../build/packets.json')).default as {
      packets: { id: string; title: string }[];
    };
    expect(packets.flatMap(({ id, title }) => textFaults(`${id}-build: ${title}`))).toEqual([]);
  });
});

describe('GAT-4, the history of this repo', () => {
  const git = (...args: string[]) => spawnSync('git', args, { cwd: HERE, encoding: 'utf8', maxBuffer: 1e9 });
  const main = git('rev-parse', '--verify', '-q', 'origin/main').status === 0 ? 'origin/main' : 'HEAD';
  it('names no AI, by the rule of the gate and by a plain look', () => {
    expect(rangeFaults(main)).toEqual([]);
    const people = git('log', '--format=%an%n%ae%n%cn%n%ce', main).stdout.split('\n');
    expect(people.length).toBeGreaterThan(3);
    expect(people.filter((one) => /anthropic|openai|codex|copilot|cursor|^claude$|\bagent\b/i.test(one))).toEqual([]);
    expect(git('log', '--format=%B', main).stdout).not.toMatch(
      /co-?authored|claude\.(ai|com)|generated with|\u{1F916}/iu,
    );
  });
});
