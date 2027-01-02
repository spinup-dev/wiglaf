import { execFileSync } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** REPO_ROOT: the merge bot runs its own clean copy of these files on the folder with the branches in it. */
export const ROOT = process.env.REPO_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '..');
export const text = (path) => readFileSync(join(ROOT, path), 'utf8');
export const json = (path, fallback) => (existsSync(join(ROOT, path)) ? JSON.parse(text(path)) : fallback);
/** The merge bot. Its name is its own: no person's, and no AI's. */
export const BOT = { name: 'wiglaf-merge[bot]', mail: 'merge@wiglaf.invalid' };
export const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e9 }).trim();

// ---------------------------------------------------------------- the rules of SPEC.md
const RULE = /^- \*\*([A-Z0-9]+-\d+)\*\* (.+?) \*\*Check \((\w+), ([A-Z]+\d+)\):\*\* (.+)$/;
export const KINDS = ['unit', 'contract', 'sql', 'security', 'crash', 'e2e', 'phone', 'visual', 'load', 'a11y', 'eval', 'cost', 'rule', 'live'];

/** Every rule of SPEC.md with its section, and every line that looks like one but can't be read. */
export function readRules(spec = text('SPEC.md')) {
  const rules = []; const unreadable = []; const sections = new Map();
  let section = 0;
  spec.split('\n').forEach((line, i) => {
    const head = /^# (\d+)\. (.+)/.exec(line);
    if (head) { section = Number(head[1]); sections.set(section, head[2]); }
    if (!/^- \*\*[A-Z0-9]+-\d+\*\*/.test(line)) return;
    const m = RULE.exec(line.trim());
    if (m) rules.push({ id: m[1], rule: m[2], kind: m[3], packet: m[4], check: m[5], section, line: i + 1 });
    else unreadable.push(i + 1);
  });
  return { rules, unreadable, sections };
}

// ---------------------------------------------------------------- the tests
const casesOf = (name) => `The suite "${name}" of contracts/suites.md, all ${SUITE_CASES[name]} cases`;
/** How many cases each shared suite has. validate.mjs counts them in contracts/suites.md. */
export const SUITE_CASES = { Blocks: 8, Computers: 36, Browsers: 30, Connections: 20, 'Chat apps': 28 };
const SUITES = [
  [/^packages\/blocks\/([^/]+)$/, 'block-', casesOf('Blocks')],
  [/^packages\/(sandbox-[^/]+)$/, '', casesOf('Computers')],
  [/^packages\/(browser-[^/]+)$/, '', casesOf('Browsers')],
  [/^services\/gateway\/src\/channels\/(?!core$)([^/]+)$/, 'channel-', casesOf('Chat apps')],
  [/^packages\/(voice)$/, 'channel-', casesOf('Chat apps')],
  [/^apps\/(extension)$/, 'browser-', casesOf('Browsers')],
  [/^packages\/connectors\/([^/]+)$/, 'connector-', casesOf('Connections')],
  [/^packages\/parts\/(phone)$/, 'parts-', 'Every part of the catalogue, in every state and both themes, from the same data as on the web'],
];
const suitesOf = (p) => p.owns.flatMap((o) => SUITES.flatMap(([folder, prefix, check]) => {
  const m = folder.exec(o);
  return m ? [{ id: `SUITE-${prefix}${m[1]}`, from: 'suite', kind: 'contract', packet: p.id, check }] : [];
}));

/** The whole catalog: one test for each rule, one for each picture, each part and each movement, one for each shared suite, one second look for each packet. */
export function makeTests(rules, packets, screens, motions = [], parts = []) {
  const builder = new Map(packets.flatMap((p) => p.screens.map((s) => [s, p.id])));
  const tests = rules.map((r) => ({ id: r.id, from: 'rule', kind: r.kind, packet: r.packet, check: r.check }));
  for (const s of screens) for (const theme of ['dark', 'light']) {
    tests.push({ id: `PIC-${s.id}-${theme}`, from: 'picture', kind: 'visual', on: s.on, packet: builder.get(s.id), check: `${s.title}, ${theme}: matches design/screens/${s.on}/${theme}/${s.id}.html` });
  }
  for (const m of motions) for (const [i, packet] of m.builtBy.entries()) {
    tests.push({ id: `MOVE-${m.id}-${packet}`, from: 'motion', kind: 'visual', on: m.on === 'both' ? ['web', 'phone'][i] : m.on, packet, check: `${m.title}: at ${m.shots.join(', ')} ms each part is where design/motion.json says, in both themes` });
  }
  for (const part of parts) for (const on of part.on) {
    tests.push({ id: `PART-${part.name}-${on}`, from: 'part', kind: 'visual', on, packet: part.builtBy[on], check: `${part.name} on the ${on}, in ${part.states.length} states and both themes: matches design/parts/${on}/{dark,light}/${part.name}.html` });
  }
  for (const p of packets) tests.push(...suitesOf(p), { id: `LOOK-${p.id}`, from: 'second look', kind: 'review', packet: p.id, check: 'Another agent tried to break it and found nothing open' });
  return tests;
}

/** Points a test is worth. The six groups add up to 100. */
export const SHARE = { rule: 50, picture: 14, part: 4, motion: 6, suite: 16, 'second look': 10 };

// ---------------------------------------------------------------- the jobs
const ONLY_TESTS = /^tests\/(?!visual)|^services\/evals$/;
/** Three jobs: write the tests, build, try to break it. A packet that only has pictures needs no test writer, since the mockups are its tests.
 *  One that is itself a test (the gates, the attacks, the load) has none either, since nobody could test it first. */
export const jobsOf = (p, rules) => {
  const isTest = p.owns.every((o) => ONLY_TESTS.test(o));
  const hasOwnTests = rules.some((r) => r.packet === p.id) || suitesOf(p).length > 0;
  return !isTest && hasOwnTests ? ['tests', 'build', 'check'] : ['build', 'check'];
};
/** Nothing starts before F01. Test writers also wait for the shapes and the fakes, or they'd invent both, and for the sample data or the shared suites
 *  when the packet uses them. On the ground floor (G0) the shapes are enough. */
const KIT = ['F02', 'F04'];
const ALSO_KIT = ['F16', 'F17'];
export const waitsFor = (p, kind, jobs) => {
  const checked = (ids) => ids.map((id) => `${id}-check`);
  if (kind === 'check') return [`${p.id}-build`];
  if (kind === 'build') return [...(jobs.includes('tests') ? [`${p.id}-tests`] : []), ...checked(p.needs)];
  if (p.id === 'F01') return [];
  return checked(p.gate === 'G0' ? ['F01', ...p.needs.filter((n) => n === 'F02')] : [...KIT, ...p.needs.filter((n) => ALSO_KIT.includes(n))]);
};

/** Longest way, in weight, from a packet to the end. Those with the most behind them go first. */
export function depth(packets) {
  const users = new Map(packets.map((p) => [p.id, packets.filter((q) => q.needs.includes(p.id))]));
  const memo = new Map();
  const walk = (p) => {
    if (!memo.has(p.id)) memo.set(p.id, p.weight + Math.max(0, ...users.get(p.id).map(walk)));
    return memo.get(p.id);
  };
  packets.forEach(walk);
  return memo;
}

// ---------------------------------------------------------------- who owns what, and is a result still true
/** The packet that owns a path: the longest folder wins, so today/mobile/pages belongs to the phone packet. */
export function ownerOf(path, packets, nobody = 'F01') {
  const hits = packets.flatMap((p) => [...p.owns, p.tests].filter((o) => path === o || path.startsWith(`${o}/`)).map((o) => ({ id: p.id, o })));
  return hits.sort((a, b) => b.o.length - a.o.length)[0]?.id ?? nobody;
}

/** Files that others may touch, or that pnpm gen makes. They don't make a result old. */
const SHARED_FILE = /(^|\/)(generated(?:\.[^/]*)?|package\.json|Cargo\.toml|\.env\.example)(\/|$)|^build\/(results\.jsonl|PROGRESS\.md|ledger\.json|tests\.json)$|^packages\/tokens\/(web|phone)\.css$/;
/** One fingerprint for everything a packet really owns. A folder inside it that belongs to someone else doesn't count. */
export function fingerprints(packets, ref = 'HEAD') {
  const lines = new Map(packets.map((p) => [p.id, []]));
  for (const line of git('-c', 'core.quotepath=off', 'ls-tree', '-r', '--full-tree', ref).split('\n').filter(Boolean)) {
    const path = line.slice(line.indexOf('\t') + 1);
    if (!SHARED_FILE.test(path) && path.includes('/')) lines.get(ownerOf(path, packets, ''))?.push(line);
  }
  return new Map([...lines].map(([id, own]) => [id, createHash('sha256').update(own.join('\n')).digest('hex')]));
}

/** CI's mark on a result. Without the key nobody can make one. */
export const sign = ({ sig, ...line }, key) => createHmac('sha256', key).update(JSON.stringify(line, Object.keys(line).sort())).digest('hex');
