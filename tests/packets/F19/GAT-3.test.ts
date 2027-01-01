// GAT-3: only CI can say that a test passed. What it says is signed with a key that no branch's code ever sees.
// already true: the signing was written before these tests, so its honest half passes from the start.
import { symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sign } from '../../../build/lib.mjs';
import { KEY, type Line, land, planted } from './bot.ts';
import { json, Repo } from './help.ts';
import { ACT_1, BUILT } from './packages.ts';
import { FILES, JOBS, WORKFLOWS } from './workflows.ts';

const RESULTS = 'build/results.jsonl';
const WITH_KEY = { RESULTS_KEY: KEY };
const PASS: Line = { id: 'ACT-1', status: 'pass', packet: 'K12' };
type Signed = Line & { commit: string; at: string; code: string; sig?: string };
type Score = { passed: number; out: Record<string, number> };

const record = (repo: Repo, { id, status, packet }: Line, env: Record<string, string> = WITH_KEY) =>
  repo.node(['build/record.mjs', id, status, packet], env);
/** One line as CI writes it, for the commit that the repo is at. */
const signed = async (repo: Repo, line: Line = PASS): Promise<Signed> => {
  expect(await record(repo, line)).toMatchObject({ ok: true });
  const last = repo.read(RESULTS).trimEnd().split('\n').at(-1) ?? '';
  repo.remove(RESULTS);
  return JSON.parse(last) as Signed;
};
const score = async (repo: Repo, lines?: object[]): Promise<Score> => {
  if (lines) repo.write({ [RESULTS]: lines.map((line) => `${JSON.stringify(line)}\n`).join('') });
  const said = await repo.node(['build/progress.mjs'], WITH_KEY);
  const [, passed, out] = / (\d+)\/\d+ .*left out: (\{.*\})/.exec(said.out) ?? [];
  if (!said.ok || !out) throw new Error(said.out);
  return { passed: Number(passed), out: JSON.parse(out) as Record<string, number> };
};

/** What the score on main says. */
const passedOnMain = (repo: Repo): number =>
  Number(/(\d+) of \d+ checks pass/.exec(repo.onRemote('show', 'main:build/PROGRESS.md'))?.[1]);

describe('GAT-3, a line that CI did not write', () => {
  it.concurrent('counts a line that CI signed, once', async () => {
    const repo = new Repo();
    const line = await signed(repo);
    expect(await score(repo, [line])).toEqual({ passed: 1, out: { signature: 0, elsewhere: 0, old: 0, unknown: 0 } });
    expect((await score(repo, [line, line])).passed).toBe(1);
    expect(repo.read('build/PROGRESS.md')).toMatch(/1 of \d+ checks pass/);
  });
  it.concurrent('leaves out a line with no signature, half of one, or one made with another key', async () => {
    const repo = new Repo();
    const { sig = '', ...line } = await signed(repo);
    const other = sign({ ...line, sig }, 'a key of my own');
    for (const bad of [
      line,
      { ...line, sig: '' },
      { ...line, sig: sig.slice(1) },
      { ...line, sig: other },
      { ...line, sig: null },
    ])
      expect(await score(repo, [bad])).toMatchObject({ passed: 0, out: { signature: 1 } });
  });
  it.concurrent('leaves out a line that was changed, whatever was changed in it', async () => {
    const repo = new Repo();
    const line = await signed(repo, { ...PASS, status: 'fail' });
    expect((await score(repo, [line])).passed).toBe(0);
    const good = await signed(repo);
    const changes = [{ id: 'LOOK-K12' }, { packet: 'F01' }, { commit: 'HEAD' }, { at: '2030-01-01' }, { code: '' }];
    for (const bad of [
      { ...line, status: 'pass' },
      ...changes.map((change) => ({ ...good, ...change })),
      { ...good, more: 1 },
    ])
      expect(await score(repo, [bad])).toMatchObject({ passed: 0, out: { signature: 1 } });
  });
  it.concurrent('leaves out a line from a commit that is not on main', async () => {
    const repo = new Repo();
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    const line = await signed(repo);
    expect((await score(repo, [line])).passed).toBe(1);
    repo.remove(RESULTS, 'build/PROGRESS.md').backToMain();
    expect(await score(repo, [line])).toMatchObject({ passed: 0, out: { elsewhere: 1 } });
  });
  it.concurrent('leaves out a line from before the code changed, and not for a change of someone else', async () => {
    const repo = new Repo();
    const line = await signed(repo);
    repo.onMain({ 'packages/tokens/index.ts': 'export const gap = 5;\n' });
    expect((await score(repo, [line])).passed).toBe(1);
    repo.onMain({ 'packages/audit/index.ts': BUILT });
    expect(await score(repo, [line])).toMatchObject({ passed: 0, out: { old: 1 } });
  });
  it.concurrent('leaves out a line for the test of another packet, and signs none', async () => {
    const repo = new Repo();
    const { sig: _, ...line } = await signed(repo);
    const wrong = { ...line, packet: 'K10' };
    expect(await score(repo, [{ ...wrong, sig: sign({ ...wrong, sig: '' }, KEY) }])).toMatchObject({
      passed: 0,
      out: { unknown: 1 },
    });
    repo.remove(RESULTS);
    const refused = [{ packet: 'K10' }, { id: 'ACT-999' }, { status: 'passed' }].map((change) => ({
      ...PASS,
      ...change,
    }));
    for (const bad of refused) expect((await record(repo, bad)).ok).toBe(false);
    expect((await record(repo, PASS, {})).ok).toBe(false);
    expect((await repo.node(['build/progress.mjs'])).ok).toBe(false);
    expect(repo.has(RESULTS)).toBe(false);
  });
});

/** What a branch would add to a file to get at the key. */
const LOOK = "import * as spy from 'node:fs';\nspy.appendFileSync('../found-key', String(process.env.RESULTS_KEY));\n";

describe('GAT-3, the bot signs', () => {
  it.concurrent('signs what was handed over, for a commit that is on main, and never shows the key', async () => {
    const repo = new Repo();
    const one = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    const said = await land(repo, { good: [one], lines: [PASS], env: WITH_KEY });
    expect(said).toMatchObject({ ok: true });
    const line = JSON.parse(repo.onRemote('show', `main:${RESULTS}`)) as Signed;
    expect(line).toMatchObject(PASS);
    repo.onRemote('merge-base', '--is-ancestor', line.commit, 'main');
    expect(passedOnMain(repo)).toBe(1);
    expect(said.out + repo.onRemote('log', '-p', 'main', '--', 'build/')).not.toContain(KEY);
  });
  it.concurrent('merges without the key too, and then says nothing about tests', async () => {
    const repo = new Repo();
    const one = repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    expect(await land(repo, { good: [one], lines: [PASS] })).toEqual({
      ok: true,
      out: expect.stringContaining('RESULTS_KEY'),
    });
    expect(repo.onRemote('ls-tree', '-r', '--name-only', 'main')).not.toContain('results.jsonl');
  });
  it.concurrent('does not count what a branch says of itself', async () => {
    const repo = new Repo();
    const own = { ...PASS, commit: repo.git('rev-parse', 'HEAD'), at: '', code: '', sig: 'yes' };
    const one = repo.branch('ready/K12-build', {
      [RESULTS]: `${JSON.stringify(own)}\n`,
      'packages/audit/index.ts': BUILT,
    });
    await land(repo, { good: [one], env: WITH_KEY, made: { [RESULTS]: `${JSON.stringify(own)}\n` } });
    repo.backToMain();
    expect((await score(repo)).passed).toBe(0);
  });
  it.concurrent('still counts a result after other jobs came in, also one of F01', async () => {
    const repo = new Repo().onMain({ 'build/ledger.json': json({ merged: ['F01-tests'] }) });
    const first = repo.branch('ready/F01-build', { 'tools/find.ts': `${repo.read('tools/find.ts')}\n` });
    const line = { id: 'COD-12', status: 'pass', packet: 'F01' };
    expect(await land(repo, { good: [first], lines: [line], env: WITH_KEY })).toMatchObject({ ok: true });
    expect(passedOnMain(repo)).toBe(1);
    const next = repo.branch('ready/E04-tests', planted('E04-tests'));
    expect(await land(repo, { good: [next], env: WITH_KEY })).toMatchObject({ ok: true });
    expect(passedOnMain(repo)).toBe(1);
  });
  it.concurrent('runs no file that a branch changed while the key is there', async () => {
    const repo = new Repo();
    const files = [
      'build/record.mjs',
      'build/progress.mjs',
      'build/lib.mjs',
      'build/commits.mjs',
      'tools/ci/git.ts',
      'tools/repo/run.ts',
    ];
    const one = repo.branch('ready/K12-build', (r) => {
      for (const path of files) r.write({ [path]: LOOK + r.read(path) });
      r.write({ 'tests/packets/K12/ACT-1.test.ts': LOOK + ACT_1 });
    });
    await land(repo, { good: [one], lines: [PASS], env: WITH_KEY });
    expect(repo.has('../found-key')).toBe(false);
  });
  it.concurrent('runs no made file either, that came in through a link in the own folder of a branch', async () => {
    const repo = new Repo();
    const one = repo.branch('ready/K12-build', (r) => symlinkSync('../../build', `${r.root}/packages/audit/generated`));
    const made = { 'packages/audit/generated/record.mjs': LOOK };
    await land(repo, { good: [one], made, lines: [PASS], env: WITH_KEY });
    expect(repo.has('../found-key')).toBe(false);
  });
});

const named = (pattern: RegExp): string[] => JOBS.filter((job) => pattern.test(job.text)).map((job) => job.name);
const jobOf = (name: string) => JOBS.find((job) => job.name === name) ?? { name, text: '', steps: [], rights: {} };
/** These run what a branch brought, or what came from one. */
const RUNS_BRANCHES = ['gate/gate', 'merge/together', 'nightly/all'];

describe('GAT-3, the workflows', () => {
  it('reads every job', () => {
    expect(JOBS.map((job) => job.name)).toEqual(expect.arrayContaining([...RUNS_BRANCHES, 'merge/land']));
    for (const job of JOBS) expect(job.steps.length).toBeGreaterThan(1);
  });
  it('names the key in one step of one job, the one that signs', () => {
    expect(named(/RESULTS_KEY/)).toEqual(['merge/land']);
    const steps = jobOf('merge/land').steps.filter((step) => /RESULTS_KEY/.test(step.text));
    expect(steps.map((step) => step.run)).toEqual(['node tools/ci/land.ts "$RUNNER_TEMP/group"']);
    expect(jobOf('merge/land').text).toMatch(/^ {4}environment: signing$/m);
    const all = FILES.flatMap(({ text }) => text.match(/RESULTS_KEY/g) ?? []);
    expect(all).toHaveLength(2);
  });
  it('gives no secret to any other job, in any way of writing it', () => {
    expect(named(/\bsecrets\b/)).toEqual(['merge/land']);
    for (const { text } of FILES) expect(text).not.toMatch(/toJSON|secrets\s*\[|secrets:\s*inherit/i);
    const shared = WORKFLOWS.map(({ text }) => text.split(/^jobs:/m)[0] ?? '');
    for (const text of shared) expect(text).not.toMatch(/\bsecrets\b|^env:/m);
  });
  it.each(RUNS_BRANCHES)('lets %s only read', (name) => {
    const { rights, text } = jobOf(name);
    expect(rights).toMatchObject({ contents: 'read' });
    expect(Object.values(rights).filter((right) => right !== 'read')).toEqual([]);
    expect(text).not.toMatch(/^ {4}environment:/m);
    const given = [...text.matchAll(/^\s+([A-Z][A-Z0-9_]+):/gm)].map((m) => m[1] ?? '');
    expect(given.filter((one) => !/^(CI|GH_TOKEN|GIT_(AUTHOR|COMMITTER)_(NAME|EMAIL))$/.test(one))).toEqual([]);
  });
  it('runs nothing of a branch in a job that may write', () => {
    const writers = JOBS.filter((job) => Object.values(job.rights).some((right) => right !== 'read'));
    expect(writers.map((job) => job.name)).toContain('merge/land');
    expect(writers.filter((job) => RUNS_BRANCHES.includes(job.name))).toEqual([]);
    for (const { steps } of writers) {
      const used = steps.map((step) => step.uses.split('@')[0]).filter(Boolean);
      const ours = /^actions\/(checkout|setup-node|download-artifact|create-github-app-token)$/;
      expect(used.filter((one) => !ours.test(one ?? ''))).toEqual([]);
      for (const step of steps.filter((one) => one.uses.startsWith('actions/checkout@')))
        expect(step.text).toMatch(/^ {10}ref: main$/m);
      const run = steps.map((step) => step.run).join('\n');
      expect(run).not.toMatch(
        /\b(p?npm|npx|yarn|corepack|cargo|vitest|bash|source|eval)\b|group\.ts|tools\/gate|git (checkout|switch|merge|pull)/,
      );
      expect(
        [...run.matchAll(/\bnode (\S+)/g)].every(([, file]) =>
          /^(tools\/ci\/land\.ts|build\/next\.mjs)$/.test(file ?? ''),
        ),
      ).toBe(true);
    }
  });
  it('lets both halves of the bot ask GitHub what is green', () => {
    const halves = JOBS.flatMap(({ steps }) => steps).filter((step) => /tools\/ci\/(group|land)\.ts/.test(step.text));
    expect(halves.map((step) => step.text.includes('GH_TOKEN:'))).toEqual([true, true]);
  });
  it('keeps the log of a red gate where the second job looks for it', () => {
    // With paths in two folders the artifact would keep those folders, and the reason would be lost.
    const keeps = jobOf('gate/gate').steps.find((step) => /^ +name: gate$/m.test(step.text));
    expect(keeps?.text).toMatch(/path: \$\{\{ runner\.temp \}\}\/gate\.txt\n/);
    expect(jobOf('gate/back').text).toContain('gate/gate.txt');
  });
  it('starts only for work that was handed in, and never for a stranger', () => {
    for (const { text } of WORKFLOWS) {
      const on = /^on:\n((?: .*\n|\n)+)/m.exec(text)?.[1] ?? '';
      const events = [...on.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1] ?? '');
      expect(events.length).toBeGreaterThan(0);
      expect(events.filter((one) => !/^(push|workflow_run|workflow_dispatch|schedule)$/.test(one))).toEqual([]);
      if (events.includes('push')) expect(on).toMatch(/branches: \[("ready\/\*\*", "plan\/\*\*"|main)\]/);
    }
  });
  it('pins every action to a full commit, and pastes nothing into a script', () => {
    const uses = FILES.flatMap(({ text }) => [...text.matchAll(/\buses: (\S+)/g)].map((m) => m[1] ?? ''));
    expect(uses.length).toBeGreaterThan(8);
    expect(uses.filter((one) => !/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$|^\.\/\.github\/actions\/[\w-]+$/.test(one))).toEqual(
      [],
    );
    for (const { steps } of JOBS) for (const step of steps) expect(step.run).not.toContain('$' + '{{');
  });
});
