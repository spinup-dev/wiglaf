// Which jobs are merged. Only the merge bot runs "merged", on main. Before F19 exists, the coordinator does.
//   node build/ledger.mjs merged K05-build     after a job's branch is merged
//   node build/ledger.mjs reopen K05           a fault was found: the packet needs a builder and a checker again
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { git, jobsOf, json, readRules, ROOT } from './lib.mjs';

const [, , action, name = ''] = process.argv;
const stop = (why) => { console.error(why); process.exit(1); };
const [id, kind] = name.split('-');
const packet = json('build/packets.json').packets.find((p) => p.id === id) ?? stop(`There's no packet ${id}.`);
const ledger = json('build/ledger.json', { merged: [] }); const merged = new Set(ledger.merged); const mending = new Set(ledger.mending ?? []);
/** A branch that's still on the remote looks like a job someone has, so nobody could take it again. */
const branches = (kinds) => {
  const names = kinds.map((k) => `refs/heads/job/${id}-${k}`);
  try { return git('ls-remote', '--heads', 'origin', ...names).split('\n').filter(Boolean).map((l) => l.split('refs/heads/')[1]); } catch { return []; }
};

if (action === 'merged') {
  const kinds = jobsOf(packet, readRules().rules);
  if (!kinds.includes(kind)) stop(`${id} has these jobs: ${kinds.join(', ')}.`);
  merged.add(name); if (kind === 'check') mending.delete(id);
} else if (action === 'reopen') {
  const left = branches(['build', 'check']);
  if (left.length) stop(`${left.join(' and ')} is still on the remote, so nobody could take it. If it's merged, delete it first: git push origin --delete ${left.join(' ')}`);
  for (const k of ['build', 'check']) merged.delete(`${id}-${k}`);
  mending.add(id);   // whoever builds on it goes on
} else stop('merged <job>, or reopen <packet>');
writeFileSync(join(ROOT, 'build/ledger.json'), `${JSON.stringify({ merged: [...merged].sort(), ...(mending.size ? { mending: [...mending].sort() } : {}) }, null, 1)}\n`);
console.log(`${action === 'reopen' ? `${id} is open again. ` : ''}${merged.size} jobs are merged. Commit build/ledger.json and push it.`);
