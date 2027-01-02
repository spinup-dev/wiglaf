// The merge bot, second half. It may write, so it runs nothing that a branch brought: only git, and files of main.
//   node tools/ci/land.ts <folder>   does the merges again by itself, adds what only the bot writes, signs the results, pushes main and deletes the branches
import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { rangeFaults } from '../../build/commits.mjs';
import { ROOT, readJson } from '../repo/run.ts';
import { deleteBranch, git, isGreen, isPlan, jobOf, mergeOne, type Ready, readyBranches, tryGit } from './git.ts';
import type { Bad, Group } from './group.ts';

const MADE = new RegExp(readFileSync(join(ROOT, 'build/rules/made.txt'), 'utf8').trim().split('\n').join('|'));
const PARTLY = new Set(['Cargo.toml', 'tests/package.json', 'deploy/.env.example']);
/** What the first half may hand over. Anything else in its folder is left there. */
const mayBeMade = (path: string): boolean =>
  PARTLY.has(path) ||
  (MADE.test(path) &&
    /^(packages|apps|services)\/[^/]+\/|^crates\/core\/src\/generated\.rs$|^(pnpm-lock\.yaml|Cargo\.lock|UPSTREAM\.md|design\/tokens\.css)$/.test(
      path,
    ));

/** A clean copy of main as it was before anything went in. Only its files run here, and never one that a branch touched. */
const CLEAN = mkdtempSync(join(tmpdir(), 'main-'));
const node = (...args: string[]): string => {
  const env = { ...process.env, REPO_ROOT: ROOT };
  const done = spawnSync(process.execPath, args, { cwd: CLEAN, encoding: 'utf8', env });
  if (done.status !== 0) throw new Error(`node ${args.join(' ')}: ${done.stdout}${done.stderr}`);
  return done.stdout;
};
const all = (folder: string): string[] =>
  existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true, recursive: true })
        .filter((file) => file.isFile())
        .map((file) => relative(folder, join(file.parentPath, file.name)))
    : [];

const packets = readJson<{ packets: { id: string; title: string }[] }>('build/packets.json').packets;
const titleOf = (branch: Ready): string =>
  isPlan(branch) ? '' : (packets.find((p) => p.id === jobOf(branch).split('-')[0])?.title ?? '');

/** What was tested isn't what's there any more. Nothing is wrong, and the next run takes it up. */
const hasMoved = ({ main, good }: Group): string | undefined => {
  if (git('rev-parse', 'origin/main') !== main) return 'main has moved since this was tested';
  const now = new Map(readyBranches().map((b) => [b.name, b.sha]));
  const moved = good.find((branch) => now.get(branch.name) !== branch.sha);
  if (moved) return `${moved.name} has moved since it was tested`;
  const red = good.find((branch) => !isGreen(branch));
  return red && `${red.name} isn't green`;
};
const merge = ({ good }: Group): void => {
  for (const branch of good) {
    const why = mergeOne(branch, titleOf(branch));
    if (why) throw new Error(`${branch.name}: ${why}`);
  }
};
/** A link on the way would lead somewhere else. */
const isPlain = (path: string): boolean =>
  path
    .split('/')
    .map((_, i, parts) => join(ROOT, ...parts.slice(0, i + 1)))
    .every((step) => !lstatSync(step, { throwIfNoEntry: false })?.isSymbolicLink());
const addMade = (from: string): void => {
  for (const path of all(join(from, 'made')).filter((p) => mayBeMade(p) && isPlain(p))) {
    mkdirSync(dirname(join(ROOT, path)), { recursive: true });
    writeFileSync(join(ROOT, path), readFileSync(join(from, 'made', path)));
  }
};
const writeLedger = ({ good, reopen }: Group): void => {
  const ledger = readJson<{ merged: string[]; mending?: string[] }>('build/ledger.json');
  const isOpen = (job: string) => reopen.some((id) => job === `${id}-build` || job === `${id}-check`);
  const jobs = [...ledger.merged, ...good.filter((b) => !isPlan(b)).map(jobOf)].filter((job) => !isOpen(job));
  const merged = [...new Set(jobs)].sort();
  // Whoever builds on a packet that was whole once goes on while it's being mended.
  const mending = [...new Set([...(ledger.mending ?? []), ...reopen])]
    .filter((id) => !merged.includes(`${id}-check`))
    .sort();
  const now = { merged, ...(mending.length ? { mending } : {}) };
  writeFileSync(join(ROOT, 'build/ledger.json'), `${JSON.stringify(now, null, 1)}\n`);
};
const maySign = (jobs: Set<string>, reopen: string[], packet: string, id: string): boolean => {
  const checked = jobs.has(`${packet}-check`);
  if (id === `LOOK-${packet}`) return checked && !reopen.includes(packet);
  return checked || jobs.has(`${packet}-build`);
};

/** The score counts only what is signed. Without the key everything is merged all the same, and the score stays where it is. */
const signResults = (from: string, group: Group): void => {
  const jobs = new Set(group.good.filter((b) => !isPlan(b)).map(jobOf));
  const path = join(from, 'results.jsonl');
  const lines = existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean) : [];
  if (!process.env.RESULTS_KEY) {
    process.stdout.write(
      'RESULTS_KEY is missing, so nothing is signed and the score stays where it is. HUMAN.md says how to add it.\n',
    );
    return;
  }
  for (const line of lines) {
    const { id, status, packet } = JSON.parse(line) as Record<string, string>;
    if (!packet || !id || !status || !maySign(jobs, group.reopen, packet, id)) continue;
    try {
      node('build/record.mjs', id, status, packet);
    } catch (error) {
      process.stdout.write(`One result doesn't count: ${String(error).slice(0, 200)}\n`);
    }
  }
  node('build/progress.mjs');
};
const commitRest = (message: string): void => {
  git('add', '-A', '--', '.', `:!${process.argv[2] ?? 'group'}`);
  if (!tryGit(['diff', '--cached', '--quiet']).ok) git('commit', '-q', '-m', message);
};

const MOST_SAID = 1500;
/** Whoever has the job sees why in `next.mjs wait` and in `next.mjs show`. */
const giveBack = (branch: Bad): void => {
  const id = isPlan(branch) ? 'plan' : (jobOf(branch).split('-')[0] ?? '');
  const why = branch.why.replaceAll('\n', ' / ').slice(-MOST_SAID);
  if (id === 'plan' || packets.some((p) => p.id === id))
    node('build/next.mjs', 'gate', id, `${branch.name} goes back: ${why}`);
  deleteBranch(branch);
};

/** The branches go in exactly as they were tested, or not at all. */
const main = async (from: string): Promise<void> => {
  git('worktree', 'add', '-q', '--force', '--detach', CLEAN, 'origin/main');
  const group = JSON.parse(readFileSync(join(from, 'group.json'), 'utf8')) as Group;
  for (const one of group.bad) giveBack(one);
  if (!group.good.length) return;
  const moved = hasMoved(group);
  if (moved) {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'again=true\n');
    throw new Error(`${moved}. The next run takes it up`);
  }
  merge(group);
  addMade(from);
  writeLedger(group);
  commitRest('What pnpm gen makes, the lock files and the ledger');
  signResults(from, group);
  commitRest('The score');
  const faults = rangeFaults(`${group.main}..HEAD`);
  if (faults.length) throw new Error(faults.join('\n'));
  git('push', '-q', `--force-with-lease=refs/heads/main:${group.main}`, 'origin', 'HEAD:refs/heads/main');
  for (const branch of group.good) {
    deleteBranch(branch);
    if (!isPlan(branch)) deleteBranch({ name: `job/${jobOf(branch)}`, sha: branch.sha });
  }
  process.stdout.write(`In: ${group.good.map((b) => b.name).join(', ')}\n`);
};
if (process.argv[1]?.endsWith('tools/ci/land.ts')) await main(process.argv[2] ?? 'group');
