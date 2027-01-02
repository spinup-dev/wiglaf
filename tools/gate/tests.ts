// The tests of a packet: is each one there, does it run, and what does it say?
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { files, ROOT, read, run, there } from '../repo/run.ts';
import type { Job, Test } from './job.ts';

export type Result = {
  id: string;
  status: 'pass' | 'fail' | 'waiting';
  why?: string;
  whys?: string[];
  failing?: string[];
};
type Assertion = { fullName: string; status: string; failureMessages?: string[] };
type Report = {
  testResults: { name: string; status: string; message?: string; assertionResults: Assertion[] }[];
};
const ENDINGS = ['.test.ts', '.spec.ts', '.flow.yaml', '.rs'];
const WITH_A_FILE = new Set(['rule', 'suite']);

const fileOf = (test: Test, folder: string): string | undefined => {
  const names = [test.id, test.id.toLowerCase().replaceAll('-', '_')];
  const ways = names.flatMap((name) =>
    ENDINGS.flatMap((ending) => [`${folder}/${name}${ending}`, `${folder}/tests/${name}${ending}`]),
  );
  return ways.find(there);
};
export const missingTests = ({ packet, tests }: Job): string[] =>
  tests
    .filter((t) => WITH_A_FILE.has(t.from) && !fileOf(t, packet.tests))
    .map(
      (t) =>
        `${t.id} has no test. Make ${packet.tests}/${t.id}${['e2e', 'visual', 'a11y'].includes(t.kind) ? '.spec.ts' : '.test.ts'}`,
    );

const OUT = 'test-results';
/** The other runners must be named explicitly when the tests job only starts Vitest. */
export const otherRunners = ({ packet, tests }: Job): string[] =>
  tests
    .filter((t) => WITH_A_FILE.has(t.from))
    .flatMap((t) => {
      const file = fileOf(t, packet.tests);
      return file && !file.endsWith('.test.ts') ? [`${t.id} was not run by Vitest (${file})`] : [];
    });

/** Runs the .test.ts files of a folder. One result for each file, named after it. */
export const runVitest = (folder: string): Result[] => {
  if (!files(/\.test\.ts$/).some((f) => f.startsWith(`${folder}/`))) return [];
  const path = join(ROOT, OUT, 'vitest.json');
  rmSync(path, { force: true });
  const ran = run('vitest', ['run', folder, '--reporter=json', `--outputFile=${OUT}/vitest.json`]);
  const failure: Result = { id: folder, status: 'fail', why: ran.out.slice(-3000) };
  if (!existsSync(path)) return [failure];
  const found = JSON.parse(readFileSync(path, 'utf8')) as Report;
  const results = found.testResults.map((file): Result => {
    const bad = file.assertionResults.filter((a) => a.status !== 'passed');
    const isGood = file.status === 'passed' && !bad.length && file.assertionResults.length > 0;
    const whys = bad.length
      ? bad.map((a) => a.failureMessages?.join('\n') || a.status)
      : [file.message || 'It has no test in it'];
    const id =
      file.name
        .split('/')
        .at(-1)
        ?.replace(/\.test\.ts$/, '') ?? file.name;
    const path = relative(ROOT, file.name);
    const failing = bad.length ? bad.map((a) => `${path}: ${a.fullName}`) : [path];
    return isGood ? { id, status: 'pass' } : { id, status: 'fail', why: whys.join('\n'), whys, failing };
  });
  if (!results.length || (!ran.ok && !results.some((r) => r.status === 'fail'))) results.push(failure);
  return results;
};

/** One line for each test, for CI to sign. */
export const writeResults = (job: Job, results: Result[]): void => {
  const known = new Set(job.tests.filter((t) => t.from !== 'second look').map((t) => t.id));
  mkdirSync(join(ROOT, OUT), { recursive: true });
  const lines = results
    .filter((r) => known.has(r.id))
    .map(({ id, status }) => JSON.stringify({ id, status, packet: job.packet.id }));
  appendFileSync(join(ROOT, OUT, `${job.name}.jsonl`), lines.map((line) => `${line}\n`).join(''));
};

/** Only the first line of a failure says what it is. The rest quotes code, in which anything may stand. */
const NOT_BUILT = /\bnot built: |^AssertionError\b|^Error: expect\(/;
const saysWhy = (job: Job, id: string): boolean => {
  const test = job.tests.find((t) => t.id === id);
  const file = test && fileOf(test, job.packet.tests);
  return file !== undefined && /already true: .{15,}/.test(read(file));
};
/** Before the code is there, every test fails, and for the right reason. One that is already true says why, in a comment "already true: ...". */
export const tooEarly = (job: Job, results: Result[]): string[] =>
  results.flatMap((r) => {
    if (r.status === 'pass')
      return saysWhy(job, r.id) ? [] : [`${r.id} passes before anything is built. So it proves nothing`];
    const firsts = (r.whys ?? [r.why ?? '']).map((why) => why.split('\n')[0] ?? '');
    const broken = firsts.find((first) => !NOT_BUILT.test(first));
    return broken === undefined
      ? []
      : [`${r.id} is broken. It should fail with "not built: ${job.packet.id}", or an expectation: ${broken}`];
  });
