// Every test of every packet that's built, one after the other, on main as it is. It changes nothing and says what broke.

import { findJob } from '../gate/job.ts';
import { pictureFaults, rustTests } from '../gate/later.ts';
import { runVitest } from '../gate/tests.ts';
import { readJson, run } from '../repo/run.ts';

const built = readJson<{ merged: string[] }>('build/ledger.json').merged.filter((job) => job.endsWith('-build'));
const faults = built.flatMap((name) => {
  const job = findJob(name);
  const rust = rustTests([job.packet.tests]).map((f) => `${name}: ${f.slice(-1500)}`);
  const tests = runVitest(job.packet.tests)
    .filter((r) => r.status === 'fail')
    .map((r) => `${name}, ${r.id}: ${(r.why ?? '').slice(0, 400)}`);
  return [...rust, ...tests, ...pictureFaults(job).map((f) => `${name}: ${f.slice(-1500)}`)];
});
const gate = run('node', ['tools/gate/main.ts'], { GATE_BASE: 'HEAD' });
const all = [...(gate.ok ? [] : [gate.out.slice(-4000)]), ...faults];
process.stdout.write(all.length ? `NO\n- ${all.join('\n- ')}\n` : `${built.length} built packets, all still right.\n`);
process.exitCode = all.length ? 1 : 0;
