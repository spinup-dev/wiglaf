// Is the plan whole? Run it after every change to SPEC.md, packets.json or design/. It also rewrites tests.json, SCREENS.md and MOTIONS.md.
//   node build/validate.mjs
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { depth, jobsOf, json, KINDS, makeTests, readRules, ROOT, SUITE_CASES, text, waitsFor } from './lib.mjs';

const faults = [];
const fault = (ok, message) => ok || faults.push(message);
const { rules, unreadable, sections } = readRules();
const { packets } = json('build/packets.json');
const { screens } = json('design/screens.json');
const { motions, curves, times } = json('design/motion.json');
const { parts } = json('design/parts.json');
const byId = new Map(packets.map((p) => [p.id, p]));
const twice = (xs) => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))];
const many = (ids) => ids.join(', ');

// ---------------------------------------------------------------- rules
fault(!unreadable.length, `SPEC.md lines that look like a rule but have no check: ${many(unreadable)}`);
fault(!twice(rules.map((r) => r.id)).length, `Rule ids used twice: ${many(twice(rules.map((r) => r.id)))}`);
for (const r of rules) {
  const p = byId.get(r.packet);
  fault(p, `${r.id} belongs to ${r.packet}, which doesn't exist`);
  fault(KINDS.includes(r.kind), `${r.id} has an unknown kind: ${r.kind}`);
  fault(!p || p.read.includes(r.section), `${r.id} is a rule of ${r.packet}, which isn't told to read its section ${r.section}`);
}

// ---------------------------------------------------------------- packets
fault(!twice(packets.map((p) => p.id)).length, `Packet ids used twice: ${many(twice(packets.map((p) => p.id)))}`);
fault(!twice(packets.flatMap((p) => p.owns)).length, `Folders with two owners: ${many(twice(packets.flatMap((p) => p.owns)))}`);
for (const p of packets) {
  fault(p.owns.length, `${p.id} owns no folder`);
  for (const n of p.needs) {
    fault(byId.has(n), `${p.id} needs ${n}, which doesn't exist`);
    if (byId.has(n)) fault(byId.get(n).gate <= p.gate, `${p.id} (${p.gate}) needs ${n}, which comes later (${byId.get(n).gate})`);
  }
  for (const n of p.read) fault(sections.has(n), `${p.id} is told to read section ${n}, which doesn't exist`);
}
const seen = new Set();
const walk = (id, path) => {
  if (path.includes(id)) return fault(false, `A circle: ${[...path, id].join(' > ')}`);
  if (seen.has(id)) return;
  for (const n of byId.get(id)?.needs ?? []) walk(n, [...path, id]);
  seen.add(id);
};
packets.forEach((p) => walk(p.id, []));

// ---------------------------------------------------------------- screens
const drawn = packets.flatMap((p) => p.screens);
const known = new Set(screens.map((s) => s.id));
fault(!twice([...screens.map((s) => s.id)]).length, `Screens listed twice in design/screens.json: ${many(twice(screens.map((s) => s.id)))}`);
fault(!twice(drawn).length, `Screens built twice: ${many(twice(drawn))}`);
const noBuilder = screens.filter((s) => !drawn.includes(s.id)).map((s) => s.id);
fault(!noBuilder.length, `Nobody builds these screens: ${many(noBuilder)}`);
const notDrawn = drawn.filter((id) => !known.has(id));
fault(!notDrawn.length, `These screens have a builder but aren't in design/screens.json: ${many(notDrawn)}`);
const noPicture = screens.flatMap((s) => ['dark', 'light'].map((theme) => `design/screens/${s.on}/${theme}/${s.id}.html`)).filter((f) => !existsSync(join(ROOT, f)));
fault(!noPicture.length, `Mockups that are missing: ${many(noPicture)}`);

// ---------------------------------------------------------------- movements
fault(!twice(motions.map((m) => m.id)).length, `Movements listed twice: ${many(twice(motions.map((m) => m.id)))}`);
const partNames = new Set(parts.map((p) => p.name));
const colors = new Set([...text('design/tokens.css').matchAll(/--([\w-]+):/g)].map((m) => m[1]));
for (const m of motions) {
  const where = `design/motion.json, ${m.id}:`;
  fault(m.builtBy.length && m.builtBy.every((id) => byId.has(id)), `${where} nobody builds it, or ${many(m.builtBy)} doesn't exist`);
  fault(m.shots.length >= 4 && m.shots.every((ms, i) => !i || ms > m.shots[i - 1]), `${where} it needs at least 4 moments, in order`);
  fault(m.parts.every((p) => partNames.has(p)), `${where} ${many(m.parts.filter((p) => !partNames.has(p)))} isn't in design/parts.json`);
  fault(m.tracks.length && m.tracks.every((t) => t.ease in curves && t.for >= 0), `${where} a movement without a known curve or time`);
  const ownTime = m.tracks.filter((t) => t.for > 0 && t.for < 400 && !Object.values(times).includes(t.for)).map((t) => `${t.el} ${t.for} ms`);
  fault(!ownTime.length, `${where} a length of its own: ${many(ownTime)}. Under 400 ms there are only ${Object.values(times).join(', ')}`);
  const names = m.tracks.flatMap((t) => [t.from, t.to]).filter((v) => typeof v === 'string' && v[0] === '$' && !colors.has(v.slice(1)));
  fault(!names.length, `${where} ${many(names)} isn't in design/tokens.css`);
  fault(['dark', 'light'].every((theme) => existsSync(join(ROOT, `design/motion/strips/${m.id}.${theme}.jpg`))), `${where} its strips of pictures are missing`);
}

// ---------------------------------------------------------------- parts
for (const p of parts) for (const on of p.on) {
  const where = `design/parts.json, ${p.name} on the ${on}:`;
  fault(byId.has(p.builtBy?.[on]), `${where} nobody builds it`);
  for (const theme of ['dark', 'light']) {
    const file = `design/parts/${on}/${theme}/${p.name}.html`;
    if (!existsSync(join(ROOT, file))) { fault(false, `${where} it isn't drawn in ${theme}`); continue; }
    const drawn = new Set([...text(file).matchAll(/data-state="([^"]+)"/g)].flatMap((m) => m[1].split('.')));
    const forgotten = p.states.filter((s) => !drawn.has(s) && !['closed', 'out'].includes(s) && !(s === 'hover' && on === 'phone') && !(s === 'dragging' && on === 'web'));
    fault(!forgotten.length, `${where} not drawn in ${theme}: ${many(forgotten)}`);
  }
}

// ---------------------------------------------------------------- what a person must get, and the versions of the server's images
const settings = text('deploy/.env.example').split('\n').filter((l) => /^[A-Z_0-9]+=.*# You\b/.test(l)).map((l) => l.split('=')[0]);
const forgotten = settings.filter((name) => !text('HUMAN.md').includes(name));
fault(!forgotten.length, `deploy/.env.example says "You", but HUMAN.md doesn't name: ${many(forgotten)}`);
const { images } = json('build/stack.json');
for (const [, image] of text('deploy/single/compose.yaml').matchAll(/^\s+image: ([^\s$]+)/gm)) {
  const [name, tag] = image.split(':');
  fault(images[name] === tag, `compose.yaml has ${image}, and stack.json has ${images[name] ?? 'nothing for it'}`);
}

// ---------------------------------------------------------------- the shared suites: the same number of cases in lib.mjs, in the table and in the list
const suites = text('contracts/suites.md');
for (const [name, cases] of Object.entries(SUITE_CASES)) {
  const row = suites.split('\n').find((l) => l.startsWith(`| ${name} |`)) ?? '';
  const listed = name === 'Blocks' ? cases : (suites.split(`## ${name}\n`)[1]?.split('\n## ')[0].match(/^- \*\*[A-Z]+-\d+\*\*/gm) ?? []).length;
  fault(listed === cases && new RegExp(`\\| ${cases}\\b`).test(row), `contracts/suites.md has ${listed} cases for ${name}, lib.mjs says ${cases}, and the table: ${row}`);
}

// ---------------------------------------------------------------- tests
const tests = makeTests(rules, packets, screens, motions, parts);
fault(!twice(tests.map((t) => t.id)).length, `Test ids used twice: ${many(twice(tests.map((t) => t.id)))}`);
const unproven = packets.filter((p) => !tests.some((t) => t.packet === p.id && t.from !== 'second look')).map((p) => p.id);
fault(!unproven.length, `Nothing proves that these are done, so each needs a rule: ${many(unproven)}`);

const count = (key) => Object.entries(Object.groupBy(tests, (t) => t[key])).map(([k, v]) => `${k} ${v.length}`).join(', ');
if (!faults.length) {
  writeFileSync(join(ROOT, 'build/tests.json'), `${JSON.stringify({ note: 'Made by validate.mjs from SPEC.md, packets.json and design/. Do not edit.', tests }, null, 1)}\n`);
  const builder = new Map(packets.flatMap((p) => p.screens.map((s) => [s, p.id])));
  const row = (s) => `| [${s.id}](../design/screens/${s.on}/dark/${s.id}.png) | ${s.on} | \`${s.route}\` | ${s.title} | ${builder.get(s.id)} |`;
  writeFileSync(join(ROOT, 'build/SCREENS.md'), `# The ${screens.length} screens\n\nMade by validate.mjs. Each one exists in dark and light.\n\n| Screen | On | Address | What it shows | Built by |\n| --- | --- | --- | --- | --- |\n${screens.map(row).join('\n')}\n`);
  const move = (m) => `| [${m.id}](../design/motion/strips/${m.id}.dark.jpg) | ${m.on === 'both' ? 'web, phone' : m.on} | ${m.title} | ${m.when} | ${m.length} ms${m.loop ? ', round and round' : ''} | ${m.builtBy.join(' ')} |`;
  writeFileSync(join(ROOT, 'build/MOTIONS.md'), `# The ${motions.length} movements\n\nMade by validate.mjs. Play them: open design/motion/index.html in a browser. Each name here opens its moments as pictures. The numbers are in design/motion.json.\n\n| Movement | On | What it is | When | Takes | Built by |\n| --- | --- | --- | --- | --- | --- |\n${motions.map(move).join('\n')}\n`);
}

// ---------------------------------------------------------------- how many agents can work at once?
const say = () => console.log(faults.length ? `NOT READY\n- ${faults.join('\n- ')}` : 'The plan is whole.');
if (faults.some((x) => x.startsWith('A circle'))) { say(); process.exit(1); }   // nothing below ends in a circle
const PART = { tests: 0.5, build: 1, check: 0.25 };
const jobs = packets.flatMap((p) => { const kinds = jobsOf(p, rules); return kinds.map((k) => ({ id: `${p.id}-${k}`, size: p.weight * PART[k], after: waitsFor(p, k, kinds) })); });
const urgent = depth(packets);
const simulate = (agents) => {
  const done = new Map(); const open = new Set(jobs); const busy = []; let now = 0; let peak = 0; let last;
  while (open.size || busy.length) {
    const ready = [...open].filter((j) => j.after.every((a) => done.has(a))).sort((a, b) => urgent.get(b.id.split('-')[0]) - urgent.get(a.id.split('-')[0]));
    while (ready.length && busy.length < agents) { const j = ready.shift(); open.delete(j); busy.push({ j, at: now + j.size }); }
    if (!busy.length) { faults.push(`Jobs that can never start: ${many([...open].slice(0, 5).map((j) => j.id))}`); break; }
    peak = Math.max(peak, busy.length); now = Math.min(...busy.map((b) => b.at));
    for (const b of busy.filter((x) => x.at === now)) { done.set(b.j.id, now); last = b.j; busy.splice(busy.indexOf(b), 1); }
  }
  return { length: now, peak, done, last };
};
const free = simulate(Number.POSITIVE_INFINITY);
/** Back from the last job, each time over the one it waited for longest. */
const chain = [];
for (let j = free.last; j; j = jobs.find((x) => x.id === [...j.after].sort((a, b) => free.done.get(b) - free.done.get(a))[0])) chain.unshift(j.id.split('-')[0]);
say();
console.log(`${rules.length} rules, ${packets.length} packets, ${screens.length} screens in 2 themes, ${tests.length} tests (${count('from')})`);
console.log(`Kinds: ${count('kind')}`);
console.log(`Jobs: ${jobs.length}. At most ${free.peak} agents can work at once. In points of work, the whole takes ${free.length} with no limit, and ${[20, 50, 100].map((n) => `${simulate(n).length} with ${n}`).join(', ')}.`);
console.log(`The longest chain: ${[...new Set(chain)].join(' > ')}`);
process.exit(faults.length ? 1 : 0);
