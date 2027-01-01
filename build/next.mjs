// What can be worked on now, and taking it. No server needed: a branch on the remote is the lock.
//   node build/next.mjs                      jobs that are ready, the most urgent first
//   node build/next.mjs show K05-build       what it is: rules, checks, pictures, folders, what to read, what was said before
//   node build/next.mjs take K05-build       take one, from the newest main. Fails if someone else has it
//   node build/next.mjs done K05-build       hand it in, when pnpm gate is green: CI looks at it with the newest main, and the bot merges it
//   node build/next.mjs wait K05-build       until it's merged, or comes back with the reason
//   node build/next.mjs free K05-build       give it back. The work is kept under old/
//   node build/next.mjs quiet                branches with no commit for 60 minutes
//   node build/next.mjs ask K05 "..."        ask for something outside your folders
//   node build/next.mjs decide K05 "..."     write down a decision. With an ask's number in it, such as #a3f2, it answers that ask
//   node build/next.mjs human K05 "..."      something only the person can do
//   node build/next.mjs notes [K05 | open]   everything, one packet, or only the asks nobody answered
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { identityFaults } from './commits.mjs';
import { depth, git, jobsOf, makeTests, readRules, ROOT, waitsFor } from './lib.mjs';

const [, , action, job, ...words] = process.argv;
const stop = (why) => { console.error(why); process.exit(1); };
const tryGit = (...args) => { try { return git(...args); } catch { return null; } };
const names = (refs, folder) => refs.split('\n').filter(Boolean).map((l) => l.split(`refs/heads/${folder}`)[1]);

// ---------------------------------------------------------------- the plan, always as it is on main, never an old copy
if (tryGit('fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main') === null) stop("Can't reach the remote, or it has no main yet.");
const onMain = (path) => tryGit('show', `origin/main:${path}`);
const planOf = (path, fallback) => { const body = onMain(path); return body ? JSON.parse(body) : fallback; };
const { packets } = planOf('build/packets.json') ?? stop('build/packets.json is not on main yet. Push the first commit.');
const { screens } = planOf('design/screens.json', { screens: [] });
const { motions } = planOf('design/motion.json', { motions: [] });
const { parts } = planOf('design/parts.json', { parts: [] });
const { rules, sections } = readRules(onMain('SPEC.md') ?? '');
const byId = new Map(packets.map((p) => [p.id, p]));
const jobs = new Map(packets.flatMap((p) => { const kinds = jobsOf(p, rules); return kinds.map((kind) => [`${p.id}-${kind}`, { p, kind, kinds }]); }));
/** The ledger says which jobs are merged. Only the merge bot writes it. */
const merged = () => new Set(planOf('build/ledger.json', { merged: [] }).merged);
const taken = () => new Set(names(git('ls-remote', '--heads', 'origin', 'refs/heads/job/*'), 'job/'));
const known = (name) => jobs.get(name) ?? stop(`There's no job ${name ?? ''}. ${byId.has(name?.split('-')[0]) ? `This packet has: ${jobsOf(byId.get(name.split('-')[0]), rules).join(', ')}.` : ''}`);
/** Packets that were whole once, and where a checker found something since. Nobody waits for those: the code is there, and it's being mended. */
const mending = () => new Set((planOf('build/ledger.json', {}).mending ?? []).map((id) => `${id}-check`));
const missing = ({ p, kind, kinds }, done) => { const usable = mending(); return waitsFor(p, kind, kinds).filter((a) => !done.has(a) && !usable.has(a)); };

// ---------------------------------------------------------------- notes, on a branch of their own that anyone may push to
const NOTES = 'refs/remotes/origin/notes';
const fetchNotes = () => tryGit('fetch', '-q', 'origin', `+refs/heads/notes:${NOTES}`) !== null;
/** No commit names an AI, and these are made without the hook. So the name is looked at here. */
const person = () => { const faults = identityFaults(); if (faults.length) stop(faults.join('\n')); };
const addNote = (path, line) => {
  person();
  const index = join(mkdtempSync(join(tmpdir(), 'notes-')), 'index');
  const at = (input, ...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', input, env: { ...process.env, GIT_INDEX_FILE: index } }).trim();
  for (let tries = 0; tries < 60; tries += 1) {
    const base = fetchNotes() ? git('rev-parse', NOTES) : null;
    if (base) at('', 'read-tree', base);
    const before = base && tryGit('show', `${base}:${path}`);
    const blob = at(`${before ? `${before}\n` : ''}${line}\n`, 'hash-object', '-w', '--stdin');
    at('', 'update-index', '--add', '--cacheinfo', `100644,${blob},${path}`);
    const next = at('', 'commit-tree', at('', 'write-tree'), ...(base ? ['-p', base] : []), '-m', `Note: ${path}`);
    if (tryGit('push', '-q', `--force-with-lease=refs/heads/notes:${base ?? ''}`, 'origin', `${next}:refs/heads/notes`) !== null) return;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 + Math.random() * 400);   // someone was faster: again, on top of theirs
  }
  stop('Could not write the note after 60 tries.');
};
/** Every line, as { kind: 'ask' | 'decide' | 'human', id, line }. An empty list when nobody has written one. */
const readNotes = () => {
  if (!fetchNotes()) return [];
  return git('ls-tree', '-r', '--name-only', NOTES).split('\n').filter(Boolean).flatMap((path) => {
    const [kind, file] = path.split('/');
    return git('show', `${NOTES}:${path}`).split('\n').filter(Boolean).map((line) => ({ kind, id: file.replace('.md', ''), line }));
  });
};
const openAsks = (notes) => notes.filter((n) => n.kind === 'ask' && !notes.some((d) => d.kind === 'decide' && d.line.includes(/#[0-9a-f]{4}/.exec(n.line)?.[0] ?? '#none')));
const printNotes = (notes) => notes.map((n) => `${n.id.padEnd(4)} ${n.kind.padEnd(6)} ${n.line.replace(/^- /, '')}`).join('\n');

// ---------------------------------------------------------------- what a job is
/** Shared shapes each kind of packet builds on, beside its sections of SPEC.md. */
const SHAPES = [
  [/^packages\/(protocol|testkit)$/, ['']],
  [/^(packages\/(blocks|client|block-kit|parts|ui-web|ui-mobile|screen-maker|speech)|apps)(\/|$)/, ['commands.ts', 'client.ts', 'block.ts']],
  [/^(packages\/(parts|screen-maker)|packages\/blocks\/live-screens)(\/|$)/, ['screen.ts']],
  [/^(packages\/(socket|client)|services\/(gateway|actors))(\/|$)/, ['wire.ts']],
  [/^(packages\/(sandbox|browser|hand-view)[^/]*|packages\/blocks\/(computers|browser)|services\/actors\/src\/hand|crates\/screend)(\/|$)/, ['compute.ts', 'computer.ts']],
  [/^crates\//, ['companion.ts']],
  [/^packages\/(blocks\/workflows|workflow)(\/|$)/, ['workflow.ts']],
];
const shapesFor = (p) => {
  const owns = (pattern) => p.owns.some((o) => pattern.test(o));
  const suites = p.id === 'F17' || makeTests([], [p], []).some((t) => t.from === 'suite');
  return [...new Set([...['services.ts', ...SHAPES.flatMap(([pattern, files]) => (owns(pattern) ? files : []))].map((f) => `contracts/protocol/${f}`),
    ...(owns(/^packages\/(db|budget|audit|access|vault|billing|retention|sso|siem)$/) ? ['contracts/postgres/'] : []), ...(owns(/^services\/actors\/src\//) ? ['contracts/sqlite/'] : []),
    ...(suites ? ['contracts/suites.md'] : []), ...(p.screens.length ? ['design/tokens.json', 'design/icons.json', 'design/story.json'] : [])])];
};
const ROLE = {
  tests: (p) => `You write the tests and no code. One file for each rule and suite, named after its id: ${p.tests}/<ID>.test.ts, or .spec.ts, .sql, .flow.yaml, or a crate for Rust. Each fails with "not built: ${p.id}".`,
  build: (p, kinds) => (kinds.includes('tests') ? 'You write the code until the gate is green. The tests under tests/ are not yours to change.' : 'Nobody wrote tests before you: the mockups, or the run itself, are the test.'),
  check: (p) => `You try to break it, and you don't fix it. Leave ${p.tests}/found/LOOK.md: at least 8 things you tried, one line each, as "- what, \`the command\`: what came of it", and a test beside it for each fault. Such a test may fail: the gate stays green, and the packet opens again for a builder.`,
};
const screenLines = (p) => p.screens.flatMap((id) => {
  const s = screens.find((x) => x.id === id);
  if (!s) return [`  ${id}  is not in design/screens.json yet. Ask`];
  const how = ['as', 'at', 'state', 'near', 'recorded'].filter((k) => s[k]).map((k) => `${k}: ${s[k]}`).join(', ');
  return [`  PIC-${id}-dark, PIC-${id}-light  design/screens/${s.on}/{dark,light}/${id}.{html,png}  at ${s.route}${how ? `  (${how})` : ''}`];
});
const partLines = (p) => parts.flatMap((x) => x.on.filter((on) => x.builtBy?.[on] === p.id).map((on) => `  PART-${x.name}-${on}  ${x.what}\n      node build/look.mjs ${x.name}${on === 'phone' ? ' --phone' : ''}   states: ${x.states.join(', ')}`));
const moveLines = (p) => motions.filter((m) => m.builtBy.includes(p.id)).map((m) => `  MOVE-${m.id}-${p.id}  ${m.title}  (${m.length} ms, design/motion/strips/${m.id}.{dark,light}.jpg)\n      When: ${m.when}\n      ${m.what}`);
const show = (name) => {
  const { p, kind, kinds } = known(name);
  const mine = rules.filter((r) => r.packet === p.id);
  const suites = makeTests([], [p], []).filter((t) => t.from === 'suite');
  const about = readNotes().filter((n) => n.id === p.id);
  const block = (title, lines) => (lines.length ? ['', title, ...lines] : []);
  const waits = missing({ p, kind, kinds }, merged());
  return [`${name}  ${p.title}  (gate ${p.gate}, weight ${p.weight}, jobs: ${kinds.join(', ')})`,
    ROLE[kind](p, kinds),
    `You may change: ${(kind === 'build' ? p.owns : kind === 'tests' ? [p.tests] : [`${p.tests}/found`]).join('  ')}`,
    ...(p.once && kind === 'build' ? [`And make, once: ${p.once.join('  ')}`] : []),
    `Uses: ${p.needs.join(' ') || 'nothing'}`, ...(waits.length ? [`Waits for: ${waits.join(' ')}`] : []),
    ...block('Read in SPEC.md:', p.read.map((n) => `  ${n}. ${sections.get(n) ?? ''}`)),
    ...block('And:', shapesFor(p).map((f) => `  ${f}`)),
    ...block('Rules and how each is checked:', mine.map((r) => `  ${r.id}  ${r.rule}\n      ${r.kind}: ${r.check}`)),
    ...block('Shared suites it must pass:', suites.map((t) => `  ${t.id}  ${t.check}`)),
    ...block('Parts it must match. Their classes come from node build/look.mjs, their pictures from design/parts/:', partLines(p)),
    ...block('Pictures it must match. The classes of each box: node build/look.mjs <screen>', screenLines(p)),
    ...block('Movements it must match. Numbers in design/motion.json, played by design/motion/index.html:', moveLines(p)),
    ...block('Said before you:', about.length ? [printNotes(about)] : [])].join('\n');
};

// ---------------------------------------------------------------- taking and giving back
const take = (name) => {
  const found = known(name); const done = merged();
  if (done.has(name)) stop(`${name} is already done.`);
  const waits = missing(found, done);
  if (waits.length) stop(`${name} isn't ready. It waits for ${waits.join(', ')}.`);
  if (git('status', '--porcelain', '--untracked-files=no')) stop('You have changes that are not committed. Commit them first, then take a job.');
  person();
  git('config', 'core.hooksPath', 'build/hooks');   // build/hooks/commit-msg looks at every message from now on
  // A commit of its own, so two agents never push the same thing, and only the first push makes the branch.
  const mine = git('commit-tree', 'origin/main^{tree}', '-p', 'origin/main', '-m', `Take ${name} (${randomUUID()})`);
  if (tryGit('push', '-q', `--force-with-lease=refs/heads/job/${name}:`, 'origin', `${mine}:refs/heads/job/${name}`) === null) stop(`${name} is taken.`);
  if (tryGit('checkout', '-q', '-B', `job/${name}`, mine) === null) {
    tryGit('push', '-q', 'origin', `:refs/heads/job/${name}`);
    stop(`Could not switch to job/${name}, so it's free again. Is a file in the way?`);
  }
  const earlier = names(git('ls-remote', '--heads', 'origin', `refs/heads/old/${name}-*`), '');
  if (earlier.length) console.log(`Tried before. Read it first: ${earlier.join(', ')}`);
  console.log(`Yours, and you're on it: job/${name}. Commit and push at least every 30 minutes, or it goes back.\nNext: node build/next.mjs show ${name}`);
};
const free = (name) => {
  known(name);
  if (tryGit('fetch', '-q', 'origin', `+refs/heads/job/${name}:refs/remotes/origin/job/${name}`) === null) stop(`Nobody has ${name}.`);
  const kept = `old/${name}-${Date.now()}`;
  git('push', '-q', 'origin', `refs/remotes/origin/job/${name}:refs/heads/${kept}`, `:refs/heads/job/${name}`);
  tryGit('push', '-q', 'origin', `:refs/heads/ready/${name}`);
  console.log(`${name} is free again. Its work is on ${kept}.`);
};
/** ready/<job> is what CI looks at. The branch job/<job> stays the lock, so an unfinished push costs no machine time. */
const done = (name) => {
  known(name);
  if (git('branch', '--show-current') !== `job/${name}`) stop(`You're not on job/${name}.`);
  // What pnpm gen made stays here, and CI makes its own. Everything else has to be in a commit.
  const isMade = new RegExp(readFileSync(join(ROOT, 'build/rules/made.txt'), 'utf8').trim().split('\n').join('|'));
  const changed = git('diff', '--name-only', 'HEAD').split('\n').filter(Boolean);
  if (changed.some((path) => !isMade.test(path))) stop('You have changes that are not committed. Commit them first.');
  if (changed.length) git('restore', '--staged', '--worktree', '--', ...changed);
  if (git('rev-parse', 'HEAD^{tree}') === git('rev-parse', `${git('merge-base', 'HEAD', 'origin/main')}^{tree}`)) stop('Nothing has changed yet.');
  // GitHub runs the workflow as it stands on the branch, so an old branch would be looked at in the old way.
  git('fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  if (tryGit('merge', '--no-edit', '-q', 'origin/main') === null) {
    tryGit('merge', '--abort');
    stop('Your work and the newest main change the same lines. Run `git merge origin/main`, settle it, run the gate, and hand it in again.');
  }
  git('push', '-q', '--force-with-lease', 'origin', `HEAD:refs/heads/job/${name}`, `+HEAD:refs/heads/ready/${name}`);
  console.log(`Handed in. CI runs the gate with the newest main, then the bot merges it.\nNext: node build/next.mjs wait ${name}`);
};
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/** The bot's commit on main begins with the name of the job. It's the sign that counts: a checker's job may leave the ledger again at once. */
const isIn = (name) => {
  git('fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  const from = tryGit('merge-base', `refs/heads/job/${name}`, 'origin/main');   // only what came in since this job was taken
  const titles = git('log', '--format=%s', ...(from ? [`${from}..origin/main`] : ['-200', 'origin/main'])).split('\n');
  if (!titles.some((title) => title.startsWith(`${name}: `))) return merged().has(name) ? `${name} is merged. Your work here is done.` : undefined;
  return merged().has(name) ? `${name} is merged. Your work here is done.` : `${name} is in, and what it found opened ${name.split('-')[0]} again for a builder. Your work here is done.`;
};
const wait = (name) => {
  const { p } = known(name);
  for (let minutes = 0; minutes < 60; minutes += 0.5) {
    const isStillThere = git('ls-remote', '--heads', 'origin', `refs/heads/ready/${name}`) !== '';
    const said = isIn(name);   // after the look at the branch: the bot pushes main first, and takes the branch away after that
    if (said) return said;
    if (!isStillThere) {
      const last = readNotes().filter((n) => n.kind === 'gate' && n.id === p.id).at(-1);
      stop(`${name} came back.\n${last?.line ?? 'It has no reason with it. Hand it in again.'}\nIf that's your work, mend it, then: node build/next.mjs done ${name}\nIf it's CI itself, or a file that isn't yours: node build/next.mjs ask ${p.id} "what and why"`);
    }
    pause(30_000);
  }
  return `${name} still waits after an hour. Look at the checks of ready/${name} on GitHub.`;
};
const quiet = () => {
  git('fetch', '-q', '--prune', 'origin', '+refs/heads/job/*:refs/remotes/origin/job/*');
  const minutes = (at) => Math.round((Date.now() / 1000 - Number(at)) / 60);
  const old = git('for-each-ref', '--format=%(committerdate:unix) %(refname:lstrip=4)', 'refs/remotes/origin/job').split('\n').filter(Boolean).map((l) => l.split(' ')).filter(([at]) => minutes(at) > 60);
  return old.map(([at, name]) => `${name}  ${minutes(at)} minutes`).join('\n') || 'Everyone is busy.';
};
const list = () => {
  const done = merged(); const busy = taken(); const urgent = depth(packets);
  const ready = [...jobs].filter(([name, found]) => !done.has(name) && !busy.has(name) && !missing(found, done).length);
  ready.sort(([, a], [, b]) => urgent.get(b.p.id) - urgent.get(a.p.id));
  return [...ready.map(([name, { p }]) => `${name.padEnd(10)} ${p.title}`), `${ready.length} ready, ${busy.size} taken, ${done.size} of ${jobs.size} done.`].join('\n');
};
const note = () => {
  if (!(byId.has(job) || (action === 'gate' && job === 'plan')) || !words.length) stop(`Say which packet and what: node build/next.mjs ${action} K05 "..."`);
  const mark = action === 'ask' ? ` #${randomUUID().slice(0, 4)}` : '';
  addNote(`${action}/${job}.md`, `- ${new Date().toISOString().slice(0, 16)}${mark} ${words.join(' ')}`);
  console.log(`Written on the notes branch.${mark ? ` Its number is${mark}.` : ''}`);
};
const notes = () => {
  const all = readNotes();
  return printNotes(job === 'open' ? openAsks(all) : all.filter((n) => !job || n.id === job.split('-')[0])) || 'No notes yet.';
};

const ACTIONS = {
  take: () => take(job), free: () => free(job), show: () => console.log(show(job)), quiet: () => console.log(quiet()),
  done: () => done(job), wait: () => console.log(wait(job)), ask: note, decide: note, human: note, gate: note, notes: () => console.log(notes()),
};
if (action && !ACTIONS[action]) stop(`There's no "${action}". Use: ${Object.keys(ACTIONS).join(', ')}, or nothing for the list.`);
(ACTIONS[action] ?? (() => console.log(list())))();
