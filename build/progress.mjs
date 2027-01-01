// The score. It reads build/results.jsonl, which only CI writes: {"id","status","packet","commit","at","code","sig"}
// A result without CI's signature, for a commit that isn't on main, or older than the code it tested, doesn't count. It needs the whole history (fetch-depth: 0).
//   node build/progress.mjs          writes build/PROGRESS.md
//   node build/progress.mjs --done   also fails until everything passes, apart from what needs a real key
import { timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fingerprints, git, json, ROOT, SHARE, sign } from './lib.mjs';

const key = process.env.RESULTS_KEY;
if (!key) { console.error('RESULTS_KEY is missing. Only CI has it, and only CI can work out the score.'); process.exit(2); }

const { packets } = json('build/packets.json');
const { tests } = json('build/tests.json');
const file = join(ROOT, 'build/results.jsonl');
const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const code = fingerprints(packets);
const onMain = new Set(git('rev-list', 'HEAD').split('\n'));

const refused = { signature: 0, elsewhere: 0, old: 0, unknown: 0 };
const packetOf = new Map(tests.map((t) => [t.id, t.packet]));
const latest = new Map();
for (const line of lines) {
  const good = Buffer.from(sign(line, key)); const given = Buffer.from(String(line.sig ?? ''));
  if (good.length !== given.length || !timingSafeEqual(good, given)) { refused.signature += 1; continue; }
  if (!onMain.has(line.commit)) { refused.elsewhere += 1; continue; }
  if (packetOf.get(line.id) !== line.packet) { refused.unknown += 1; continue; }
  latest.set(line.id, line);
}
const state = (t) => {
  const line = latest.get(t.id);
  if (!line) return 'none';
  if (line.code !== code.get(t.packet)) { refused.old += 1; return 'old'; }
  return line.status;
};
const states = new Map(tests.map((t) => [t.id, state(t)]));
const passed = (xs) => xs.filter((t) => states.get(t.id) === 'pass').length;
const score = (xs) => {
  let points = 0; let of = 0;
  for (const [from, share] of Object.entries(SHARE)) {
    const group = xs.filter((t) => t.from === from);
    if (group.length) { points += (passed(group) / group.length) * share; of += share; }
  }
  return of ? (points / of) * 100 : 0;
};
const pct = (n) => (n >= 100 ? '100%' : `${Math.min(99.9, Math.floor(n * 10) / 10)}%`);           // never rounds up to done
const bar = (n) => '█'.repeat(Math.floor(n / 5)).padEnd(20, '░');
const of = (ids) => tests.filter((t) => ids.has(t.packet));

const gates = [...new Set(packets.map((p) => p.gate))].map((g) => ({ g, s: score(of(new Set(packets.filter((p) => p.gate === g).map((p) => p.id)))) }));
const perPacket = packets.map((p) => ({ p, xs: tests.filter((t) => t.packet === p.id) })).map((r) => ({ ...r, s: score(r.xs) }));
const failing = tests.filter((t) => ['fail', 'old'].includes(states.get(t.id)));
const whole = score(tests);
const out = `# Progress

**${pct(whole)}** ${bar(whole)}  ${passed(tests)} of ${tests.length} checks pass. ${perPacket.filter((r) => r.s >= 100).length} of ${packets.length} packets are done.

| Gate | Done | |
| --- | --- | --- |
${gates.map(({ g, s }) => `| ${g} | ${pct(s)} | ${bar(s)} |`).join('\n')}

| What | Pass |
| --- | --- |
${Object.keys(SHARE).map((f) => { const xs = tests.filter((t) => t.from === f); return `| ${f} | ${passed(xs)} of ${xs.length} |`; }).join('\n')}

${failing.length ? `## Failing now\n\n${failing.slice(0, 50).map((t) => `- **${t.id}** (${t.packet}${states.get(t.id) === 'old' ? ', the code changed since' : ''}) ${t.check}`).join('\n')}\n` : ''}
## Packets

| Packet | Done | Checks |
| --- | --- | --- |
${perPacket.map(({ p, xs, s }) => `| ${p.id} ${p.title} | ${pct(s)} | ${passed(xs)} of ${xs.length} |`).join('\n')}

Results left out: ${refused.signature} not signed by CI, ${refused.elsewhere} for a commit that isn't on main, ${refused.old} older than the code, ${refused.unknown} for unknown checks.
`;
writeFileSync(join(ROOT, 'build/PROGRESS.md'), out);
console.log(`${pct(whole)}  ${passed(tests)}/${tests.length}  ${gates.map(({ g, s }) => `${g} ${pct(s)}`).join('  ')}  left out: ${JSON.stringify(refused)}`);
if (process.argv.includes('--done') && whole < 100) {
  const open = tests.filter((t) => states.get(t.id) !== 'pass');
  // These need a real key, which only a person can get: live and eval rules, and the second look at a packet that has nothing else.
  const needsKey = (t) => ['live', 'eval'].includes(t.kind);
  const onlyKey = (id) => tests.filter((t) => t.packet === id && t.from !== 'second look').every(needsKey);
  const waits = open.every((t) => ['none', 'waiting'].includes(states.get(t.id)) && (needsKey(t) || (t.from === 'second look' && onlyKey(t.packet))));
  console.log(waits ? `Done, apart from ${open.length} checks that need a real key: ${open.map((t) => t.id).join(', ')}. See HUMAN.md.` : `Not done: ${open.length} checks are open.`);
  if (!waits) process.exit(1);
}
