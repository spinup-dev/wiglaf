// Local build flow, without GitHub. Every packet stays on this machine: a job is a local branch, landing merges it into main.
//   node build/local.mjs take K05-build      make the branch (or resume it) from main
//   node build/local.mjs gate K05-build      pnpm gate, against local main
//   node build/local.mjs land K05-build      gate, merge into main, write the ledger, drop the branch
//   node build/local.mjs reopen K05          a checker found a fault: open the packet for a builder again
//   node build/local.mjs state               what is ready, taken and done
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { git, jobsOf, json, readRules, ROOT, waitsFor } from './lib.mjs';

const [, , action, name = ''] = process.argv;
const stop = (why) => {
  console.error(why);
  process.exit(1);
};
const plain = (args, input) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', input, env: { ...process.env, GIT_EDITOR: 'true' } }).trim();
const tryPlain = (args) => {
  try {
    return plain(args);
  } catch {
    return null;
  }
};
const current = () => tryPlain(['branch', '--show-current']) ?? '';
const dirty = () => plain(['status', '--porcelain', '--untracked-files=no']);
const isMade = () =>
  new RegExp(readFileSync(join(ROOT, 'build/rules/made.txt'), 'utf8').trim().split('\n').join('|'));
/** The primary checkout, where main lives. A job runs in a linked worktree, whose main can't be checked out. */
const primary = () => plain(['worktree', 'list', '--porcelain']).split('\n')[0].replace(/^worktree /, '');
const at = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_EDITOR: 'true' } }).trim();
const tryAt = (args, cwd) => {
  try {
    return at(args, cwd);
  } catch {
    return null;
  }
};
const ledger = (where) => {
  const path = join(where, 'build/ledger.json');
  return JSON.parse(readFileSync(path, 'utf8'));
};
const saveLedger = (where, next) => {
  const { message, ...kept } = next;
  writeFileSync(join(where, 'build/ledger.json'), `${JSON.stringify(kept, null, 1)}\n`);
  at(['add', '-f', '--', 'build/ledger.json'], where);
  // A second round of a job that is already in changes nothing here, and git makes no empty commit.
  if (tryAt(['diff', '--cached', '--quiet', 'HEAD', '--', 'build/ledger.json'], where) !== null) return false;
  at(['commit', '-q', '-m', message], where);
  return true;
};

const take = (job) => {
  if (!job) stop('Say which job: node build/local.mjs take K05-build');
  const exists = tryPlain(['rev-parse', '--verify', '--quiet', `refs/heads/job/${job}`]) !== null;
  if (exists) {
    if (current() !== `job/${job}`) plain(['checkout', '-q', `job/${job}`]);
    console.log(`Resumed job/${job}.\nNext: GATE_BASE=main pnpm gate ${job}`);
    return;
  }
  const merged = new Set(ledger(primary()).merged ?? []);
  if (merged.has(job)) stop(`${job} is already in the ledger. If you must build it again: node build/local.mjs reopen ${job.split('-')[0]}`);
  const d = dirty();
  if (d) stop(['You have changes that are not committed. Commit them first, then take a job.', d].join('\n'));
  plain(['checkout', '-q', '-b', `job/${job}`, 'main']);
  console.log(`Yours, and you're on it: job/${job}.\nNext: node build/next.mjs show ${job}`);
};

const gate = (job) => {
  const r = spawnSync('node', ['tools/gate/main.ts', ...(job ? [job] : [])], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, GATE_BASE: 'main' },
  });
  return r.status ?? 1;
};

/** Why pnpm calls an install old, or nothing. It compares package.json files, catalogs, lock file and its own note of the last install, in
 *  a tenth of a second, and installs nothing. It can't see a file that is gone or changed inside node_modules, nor what pnpm gen or cargo makes. */
const oldInstall = (where) => {
  // pnpm turns this look off for whatever it starts itself, in the same variable, and the variable wins over a flag.
  const env = { ...process.env, pnpm_config_verify_deps_before_run: 'error' };
  const ran = spawnSync('pnpm', ['exec', 'node', '--version'], { cwd: where, encoding: 'utf8', env });
  if (ran.status === 0) return '';
  const said = `${ran.stdout ?? ''}${ran.stderr ?? ''}${ran.error ?? ''}`.trim();
  return /^\s*× (.+)$/m.exec(said)?.[1] ?? (said || 'pnpm gave no reason');
};

/** Where the gate leaves what the tests of a packet said: Vitest's in one file, the browser's in the other. */
const SAID = { vitest: 'test-results/vitest.json', browser: 'test-results/pictures.jsonl' };
/** The tests that fail in a check job's green gate: the ones it names as "fails, so F14 opens again", by the same rule, and the browser's, which
 *  it lets through without a word. A test that left no result is no pass: then nobody knows, and this throws. */
const failingTests = (folder) => {
  const tests = plain(['ls-files', '-z', '--', folder]).split('\0');
  const failing = [];
  const wanted = tests.filter((path) => path.endsWith('.test.ts'));
  if (wanted.length) {
    const files = new Map(JSON.parse(readFileSync(join(ROOT, SAID.vitest), 'utf8')).testResults.map((f) => [relative(ROOT, f.name), f]));
    const unread = wanted.filter((path) => !files.has(path));
    if (unread.length) throw new Error(`${SAID.vitest} says nothing of ${unread.join(', ')}`);
    for (const [path, file] of files) {
      const bad = file.assertionResults.filter((a) => a.status !== 'passed');
      if (bad.length) failing.push(...bad.map((a) => `${path}: ${a.fullName}`));
      else if (file.status !== 'passed' || !file.assertionResults.length) failing.push(path);
    }
  }
  const specs = tests.filter((path) => path.startsWith(`${folder}/found/`) && path.endsWith('.spec.ts'));
  if (specs.length) {
    const lines = readFileSync(join(ROOT, SAID.browser), 'utf8').split('\n').filter(Boolean);
    const status = new Map(lines.map((line) => JSON.parse(line)).map((r) => [r.id, r.status]));
    for (const path of specs) {
      const said = status.get(basename(path, '.spec.ts'));
      if (said !== 'pass' && said !== 'fail') throw new Error(`${SAID.browser} says nothing of ${path}`);
      if (said === 'fail') failing.push(path);
    }
  }
  return failing;
};

const land = (job) => {
  if (!job) stop('Say which job: node build/local.mjs land K05-build');
  if (current() !== `job/${job}`) stop(`You're not on job/${job}. Run: node build/local.mjs take ${job}`);
  // An old copy of this script on the branch would write the ledger the old way.
  if (tryAt(['diff', '--name-only', 'main', '--', 'build/local.mjs'], ROOT)) {
    stop('build/local.mjs here is older than main\'s. Run `git merge main`, then land again.');
  }
  const home = primary();
  const old = oldInstall(home);
  if (old) stop(`The install in ${home} is old: ${old}. Nothing is merged. Run \`pnpm install\` there, then land again.`);
  const made = isMade();
  const changed = plain(['diff', '--name-only', 'HEAD']).split('\n').filter(Boolean);
  if (changed.some((p) => !made.test(p))) stop('You have changes that are not committed. Commit them first.');
  if (changed.length) plain(['restore', '--staged', '--worktree', '--', ...changed]);
  // Everything the job has, including its last commit: gate the branch against the newest local main.
  if (tryAt(['merge', '-q', '--no-edit', 'main'], ROOT) === null) {
    tryAt(['merge', '--abort'], ROOT);
    stop(`${job} and main change the same lines. Merge main into job/${job}, settle it, then land again.`);
  }
  // What an earlier run left must not pass for what this one says.
  for (const path of Object.values(SAID)) rmSync(join(ROOT, path), { force: true });
  if (gate(job) !== 0) stop(`${job} is not green against main. Mend it, then land again.`);
  const [id, kind] = job.split('-');
  const { packets } = json('build/packets.json');
  const packet = packets.find((p) => p.id === id) ?? stop(`There's no packet ${id}.`);
  let failing = [];
  try {
    if (kind === 'check') failing = failingTests(packet.tests);
  } catch (error) {
    stop(`The gate is green, but what ${job} found can't be read: ${error.message}\nNothing is merged, and the ledger is as it was.`);
  }
  const head = plain(['rev-parse', 'job/' + job]);
  at(['checkout', '-q', 'main'], home);
  // main may have moved since the gate ran. Nothing looks at that again, so land one job at a time.
  if (tryAt(['merge', '-q', '--no-ff', '--no-edit', '-m', `${job}: ${packet.title}`, head], home) === null) {
    at(['merge', '--abort'], home);
    stop(`${job} and main change the same lines. Merge main into job/${job} in its own folder, settle it, gate, land again.`);
  }
  if (current() === `job/${job}`) plain(['checkout', '-q', '--detach']);
  const next = ledger(home);
  const merged = new Set(next.merged ?? []);
  const mending = new Set(next.mending ?? []);
  merged.add(job);
  if (kind === 'check') mending.delete(id);
  next.merged = [...merged].sort();
  if (mending.size) next.mending = [...mending].sort();
  else delete next.mending;
  next.message = `${job} is in`;
  const isNew = saveLedger(home, next);
  tryAt(['branch', '-D', `job/${job}`], home);
  console.log(`${job} is on main. The ledger ${isNew ? 'says so' : 'already said so, and stays as it was'}.`);
  if (failing.length) {
    // A checker's failing test is meant to land and open the packet again for a builder.
    const after = ledger(home);
    const m = new Set(after.mending ?? []);
    const done = new Set((after.merged ?? []).filter((j) => j !== `${id}-build` && j !== `${id}-check`));
    m.add(id);
    after.merged = [...done].sort();
    after.mending = [...m].sort();
    after.message = `${id} is open again: its checker found a fault`;
    saveLedger(home, after);
    console.log(`${id} is open again for a builder (mending). These fail:\n- ${failing.join('\n- ')}`);
  }
};

const reopen = (id) => {
  if (!id) stop('Say which packet: node build/local.mjs reopen K05');
  const home = primary();
  const next = ledger(home);
  const merged = new Set((next.merged ?? []).filter((j) => j !== `${id}-build` && j !== `${id}-check`));
  const mending = new Set([...(next.mending ?? []), id]);
  next.merged = [...merged].sort();
  next.mending = [...mending].sort();
  next.message = `${id} is open again`;
  saveLedger(home, next);
  console.log(`${id} is open again.`);
};

const state = () => {
  const home = primary();
  const { packets } = JSON.parse(readFileSync(join(home, 'build/packets.json'), 'utf8'));
  const { rules } = readRules();
  const l = ledger(home);
  const done = new Set(l.merged ?? []);
  const busy = new Set(
    plain(['for-each-ref', '--format=%(refname:short)', 'refs/heads/job'])
      .split('\n')
      .filter(Boolean)
      .map((b) => b.replace(/^job\//, '')),
  );
  const rows = [];
  for (const p of packets) {
    for (const kind of jobsOf(p, rules)) {
      const job = `${p.id}-${kind}`;
      if (!done.has(job) && !busy.has(job)) rows.push(`${job.padEnd(12)} ${p.title}`);
    }
  }
  console.log([...rows, `${done.size} done, ${busy.size} taken, ${rows.length} next`].join('\n'));
};

/** Jobs whose waits are all merged (or usable as mending), and nobody has taken. */
const ready = () => {
  const home = primary();
  const { packets } = JSON.parse(readFileSync(join(home, 'build/packets.json'), 'utf8'));
  const { rules } = readRules();
  const l = ledger(home);
  const done = new Set(l.merged ?? []);
  const usable = new Set((l.mending ?? []).map((id) => `${id}-check`));
  const busy = new Set(
    plain(['for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads/job'])
      .split('\n')
      .filter(Boolean)
      .map((b) => b.replace(/^job\//, '')),
  );
  const out = [];
  for (const p of packets) {
    const kinds = jobsOf(p, rules);
    for (const k of kinds) {
      const job = `${p.id}-${k}`;
      if (done.has(job) || busy.has(job)) continue;
      if (waitsFor(p, k, kinds).every((a) => done.has(a) || usable.has(a))) out.push(job);
    }
  }
  console.log(out.length ? out.join('\n') : 'none ready');
};

const ACTIONS = { take, gate, land, reopen, state, ready };
if (!ACTIONS[action]) stop(`Use: ${Object.keys(ACTIONS).join(', ')}  (e.g. node build/local.mjs take F02-build)`);
ACTIONS[action](name);
