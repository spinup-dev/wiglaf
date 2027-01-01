// CI calls this after a test run, in a job of its own that never runs a branch's code:
//   node build/record.mjs <test id> pass|fail|waiting <packet id>
// Waiting: it needs a real key, and ran only against recorded answers.
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { fingerprints, git, json, ROOT, sign } from './lib.mjs';

const [, , id, status, packet] = process.argv;
const key = process.env.RESULTS_KEY;
const stop = (why) => { console.error(why); process.exit(2); };
if (!key || !['pass', 'fail', 'waiting'].includes(status)) stop('Needs RESULTS_KEY, a test id, pass, fail or waiting, and a packet id.');
const { packets } = json('build/packets.json');
const test = json('build/tests.json').tests.find((t) => t.id === id);
if (!test) stop(`There's no test ${id} in build/tests.json.`);
if (test.packet !== packet) stop(`${id} belongs to ${test.packet}, not to ${packet}.`);
const line = { id, status, packet, commit: git('rev-parse', 'HEAD'), at: new Date().toISOString(), code: fingerprints(packets).get(packet) };
appendFileSync(join(ROOT, 'build/results.jsonl'), `${JSON.stringify({ ...line, sig: sign(line, key) })}\n`);
