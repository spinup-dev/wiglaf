// The merge bot, first half. It may read and nothing else, since it runs the branches' code.
//   node tools/ci/group.ts <folder>   puts up to 8 green branches on the newest main, runs everything, splits the group when it fails,
//                                     and leaves in the folder what the second half (land.ts) needs: which jobs, the made files, the results
import { appendFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ownerOf } from '../../build/lib.mjs';
import { findJob, type Job } from '../gate/job.ts';
import { pictureFaults, pictureResults, rustTests } from '../gate/later.ts';
import { mayChange } from '../gate/scope.ts';
import { runVitest } from '../gate/tests.ts';
import { listed, ROOT, readJson, run } from '../repo/run.ts';
import { git, isGreen, isPlan, jobOf, mergeOne, type Ready, readyBranches } from './git.ts';

const MOST = 8;
const INTO = process.argv[2] ?? 'group';
export type Bad = Ready & { why: string };
export type Group = { main: string; good: Ready[]; bad: Bad[]; reopen: string[] };

/** The largest set that passes together. When all of them fail, it's halved, until each bad one stands alone. */
export const largestGood = async <T>(
  all: T[],
  test: (some: T[]) => Promise<string | undefined>,
  onBad: (one: T, why: string) => void,
  base: T[] = [],
): Promise<T[]> => {
  if (!all.length) return base;
  const why = await test([...base, ...all]);
  if (why === undefined) return [...base, ...all];
  const [only] = all;
  if (all.length === 1 && only !== undefined) {
    onBad(only, why);
    return base;
  }
  const half = Math.ceil(all.length / 2);
  const left = await largestGood(all.slice(0, half), test, onBad, base);
  return largestGood(all.slice(half), test, onBad, left);
};

// Check the gate itself with the code and ownership list loaded from main, before running a branch.
const guarded = /^(tools|build|\.github)\/|^(package\.json|biome\.json|tsconfig\.json|vitest\.config\.ts)$/;
const inspect = (head: string, branch: Ready): string | undefined => {
  const paths = listed('diff', '--no-renames', '--name-only', `${head}...${branch.sha}`);
  if (isPlan(branch)) {
    const changed = paths.find(
      (p) =>
        guarded.test(p) &&
        !/^build\/(packets\.json|make-packets\.mjs|stack\.json|ledger\.json|tests\.json|SCREENS\.md|MOTIONS\.md|REPORT\.md)$/.test(
          p,
        ),
    );
    return changed && `${changed} isn't part of the plan`;
  }
  const job = findJob(jobOf(branch));
  const changed = paths.find((p) => (guarded.test(p) || /^tests\/(packets|visual)\//.test(p)) && !mayChange(p, job));
  return changed && `${changed} isn't yours to change`;
};
const mergeChecked = (branch: Ready): string | undefined => {
  try {
    return mergeOne(branch, isPlan(branch) ? '' : findJob(jobOf(branch)).packet.title);
  } catch (error) {
    return String(error);
  }
};
/** Puts main and these branches together in this folder. The first that clashes is a fault of its own. */
const together = (main: string, branches: Ready[]): Bad | undefined => {
  git('reset', '-q', '--hard', main);
  // What the last try made, and a branch that isn't in this one brought, goes too.
  git('clean', '-fdq', '--', '.', `:!${INTO}`);
  for (const branch of branches) {
    const why = mergeChecked(branch);
    if (why) return { ...branch, why };
  }
  return undefined;
};

const builtJobs = (branches: Ready[]): string[] => {
  const { merged } = readJson<{ merged: string[] }>('build/ledger.json');
  const built = [...merged, ...branches.filter((b) => !isPlan(b)).map(jobOf)].filter((job) => job.endsWith('-build'));
  return [...new Set(built)].filter((job) => existsSync(join(ROOT, `tests/packets/${job.split('-')[0]}`)));
};
/** The built packets whose pictures this group's code changes can reach, through what packets need. */
const reachedBy = (main: string, jobs: string[]): string[] => {
  const { packets } = readJson<{ packets: { id: string; needs: string[] }[] }>('build/packets.json');
  // Tests change no drawn code. New ones of a checker are its own finding.
  const changed = listed('diff', '--no-renames', '--name-only', `${main}..HEAD`).filter(
    (path) => !path.startsWith('tests/'),
  );
  const owners = new Set(changed.map((path) => ownerOf(path, packets)));
  const reaches = (id: string, seen = new Set<string>()): Set<string> => {
    for (const need of packets.find((p) => p.id === id)?.needs ?? [])
      if (!seen.has(need)) {
        seen.add(need);
        reaches(need, seen);
      }
    return seen;
  };
  return jobs.filter((job) => {
    const id = job.split('-')[0] ?? '';
    return owners.has(id) || [...reaches(id)].some((need) => owners.has(need));
  });
};
/** A checker's own new tests may fail: that's what they're for. They open the packet again, and keep nobody out. */
const foundBy = (branches: Ready[]): string[] =>
  branches
    .filter((b) => !isPlan(b) && jobOf(b).endsWith('-check'))
    .flatMap((b) => ['--exclude', `tests/packets/${jobOf(b).split('-')[0]}/found/**`]);
/** The whole repo's gate, and the tests of every packet that's built and that this group reaches. */
const passes = (main: string, branches: Ready[]): string | undefined => {
  const clash = together(main, branches);
  if (clash) return clash.why;
  const packages = run('pnpm', ['install', '--no-frozen-lockfile', '--silent']);
  if (!packages.ok) return packages.out.slice(-1500);
  // In a program of its own: a faulty gen.ts of one branch may not stay in memory for the next try.
  const made = run('node', ['tools/gen/main.ts']);
  if (!made.ok) return made.out.slice(-1500);
  const gate = run('node', ['tools/gate/main.ts'], { GATE_BASE: main });
  if (!gate.ok) return gate.out.slice(-3000);
  const jobs = builtJobs(branches);
  const folders = jobs.map((job) => `tests/packets/${job.split('-')[0]}`);
  const rust = rustTests(folders);
  if (rust.length) return rust.join('\n');
  const tests = folders.length ? run('vitest', ['run', ...folders, ...foundBy(branches)]) : { ok: true, out: '' };
  if (!tests.ok) return tests.out.slice(-3000);
  const pictures = reachedBy(main, jobs).flatMap((name) => pictureFaults(findJob(name)));
  return pictures.length ? pictures.join('\n').slice(-3000) : undefined;
};

type Line = { id: string; status: string; packet: string };
/** What the packets of this group say on the new main. A checker's failing test opens the packet again. */
const resultsOf = (jobs: Job[]): { lines: Line[]; reopen: string[] } => {
  const lines: Line[] = [];
  const reopen = new Set<string>();
  for (const job of jobs.filter((j) => j.kind !== 'tests')) {
    const known = new Set(job.tests.filter((t) => t.from !== 'second look').map((t) => t.id));
    const faults = pictureFaults(job);
    const pictures = pictureResults();
    const all = [...runVitest(job.packet.tests), ...pictures];
    lines.push(
      ...all.filter((r) => known.has(r.id)).map((r) => ({ id: r.id, status: r.status, packet: job.packet.id })),
    );
    const isBroken = job.kind === 'check' && (faults.length > 0 || all.some((r) => r.status === 'fail'));
    if (isBroken) reopen.add(job.packet.id);
    if (job.kind === 'check' && !isBroken)
      lines.push({ id: `LOOK-${job.packet.id}`, status: 'pass', packet: job.packet.id });
  }
  return { lines, reopen: [...reopen] };
};

const keep = (group: Group, lines: Line[]): void => {
  const into = INTO;
  rmSync(into, { recursive: true, force: true });
  mkdirSync(join(into, 'made'), { recursive: true });
  const made = group.good.length ? (JSON.parse(run('node', ['tools/gen/main.ts', '--list']).data) as string[]) : [];
  for (const path of [...made, 'pnpm-lock.yaml', 'Cargo.lock']) {
    if (!existsSync(join(ROOT, path))) continue;
    mkdirSync(dirname(join(into, 'made', path)), { recursive: true });
    cpSync(join(ROOT, path), join(into, 'made', path));
  }
  writeFileSync(join(into, 'results.jsonl'), lines.map((line) => `${JSON.stringify(line)}\n`).join(''));
  writeFileSync(join(into, 'group.json'), `${JSON.stringify(group, null, 1)}\n`);
};

const candidates = (head: string, bad: Bad[]): Ready[] =>
  readyBranches()
    .filter(isGreen)
    .filter((branch) => {
      try {
        const why = inspect(head, branch);
        if (!why) return true;
        bad.push({ ...branch, why });
      } catch (error) {
        bad.push({ ...branch, why: String(error) });
      }
      return false;
    });

const choose = async (head: string, all: Ready[], bad: Bad[]) => {
  // When main itself is broken, nobody's work is at fault. So nobody goes back, and the run says so.
  let isMainRed: boolean | undefined;
  const say = (branch: Ready, why: string): void => {
    isMainRed ??= passes(head, []) !== undefined;
    if (!isMainRed) bad.push({ ...branch, why });
  };
  let good: Ready[] = [];
  for (let offset = 0; offset < all.length; offset += MOST) {
    good = await largestGood(all.slice(offset, offset + MOST), async (some) => passes(head, some), say);
    if (good.length || !isMainRed) break;
  }
  return { good, isMainRed };
};

const main = async (): Promise<void> => {
  const head = git('rev-parse', 'origin/main');
  const bad: Bad[] = [];
  const all = candidates(head, bad);
  const { good, isMainRed } = await choose(head, all, bad);
  // The folder holds the last try. Put the good ones together once more, and ask each packet.
  if (good.length) {
    const failure = passes(head, good);
    if (failure !== undefined) throw new Error(failure);
  } else git('reset', '-q', '--hard', head);
  if (isMainRed) process.stdout.write('::error::main itself is red. Nobody goes back for it. Mend main first\n');
  const jobs = good.filter((b) => !isPlan(b)).map((b) => findJob(jobOf(b)));
  const { lines, reopen } = resultsOf(jobs);
  keep({ main: head, good, bad, reopen }, lines);
  const out = process.env.GITHUB_OUTPUT;
  if (out) appendFileSync(out, `any=${good.length + bad.length > 0}\nmore=${all.length > MOST}\n`);
  process.stdout.write(`${good.length} go in: ${good.map((b) => b.name).join(', ') || 'none'}\n`);
  for (const { name, why } of bad) process.stdout.write(`\n${name} goes back: ${why}\n`);
};
if (process.argv[1]?.endsWith('tools/ci/group.ts')) await main();
