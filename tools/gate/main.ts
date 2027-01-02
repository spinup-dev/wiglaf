// pnpm gate K05-build   every check for this kind of job, in the same order as CI. The first stage with a fault stops it
// pnpm gate             the checks for the whole repo, as the merge bot runs them
import { rangeFaults } from '../../build/commits.mjs';
import { madeFiles, makeAll } from '../gen/main.ts';
import { holeNotes, knownHoles } from '../repo/holes.ts';
import { ignoreFaults } from '../repo/ignores.ts';
import { layerFaults } from '../repo/layers.ts';
import { licenceFaults } from '../repo/licences.ts';
import { shapeFaults } from '../repo/packages.ts';
import { type Check, read, run, there } from '../repo/run.ts';
import { secretFaults, secretNotes } from '../repo/secrets.ts';
import { sizeFaults } from '../repo/sizes.ts';
import { stackFaults } from '../repo/stack.ts';
import { baseOf, findJob, type Job } from './job.ts';
import { mutationFaults, mutationNotes, pictureFaults, pictureNotes, pictureResults, unitFaults } from './later.ts';
import { scopeFaults } from './scope.ts';
import { missingTests, otherRunners, type Result, runVitest, tooEarly, writeResults } from './tests.ts';

/** Notes stop nobody. They're asked for after the checks, and say what a bare "ok" would hide. */
type Stage = { name: string; checks: Record<string, Check>; notes?: () => string[] };
/** A program that says itself what's wrong. Its last lines are enough to find it. */
const program =
  (name: string, ...args: string[]): Check =>
  () => {
    const ran = run(name, args);
    return ran.ok ? [] : [ran.out.slice(-6000)];
  };
const hasRust = (): boolean => /^ {2}"/m.test(read('Cargo.toml').split('[workspace.package]')[0] ?? '');
const rust =
  (...args: string[]): Check =>
  () =>
    hasRust() ? program('cargo', ...args)() : [];
const oldFiles: Check = async () =>
  Object.entries(await madeFiles()).flatMap(([path, body]) =>
    there(path) && read(path) === body ? [] : [`${path} is old. Run pnpm gen`],
  );

const CODE = ['apps', 'services', 'packages', 'products', 'crates', 'tools'];

const shape: Stage = {
  name: 'Types, lint, format',
  checks: {
    types: program('tsc', '--noEmit', '-p', 'tsconfig.json'),
    lint: program('biome', 'check', '--error-on-warnings', '--max-diagnostics=40', '.'),
    clippy: rust('clippy', '--workspace', '--all-targets', '--locked', '--', '-D', 'warnings'),
    rustfmt: rust('fmt', '--all', '--check'),
  },
};
const order: Stage = {
  name: 'Layers, copies, unused code, licences, secrets, commits',
  checks: {
    'made files': oldFiles,
    versions: stackFaults,
    layers: layerFaults,
    packages: shapeFaults,
    ignores: ignoreFaults,
    sizes: sizeFaults,
    copies: () => program('jscpd', '--config', 'build/rules/jscpd.json', ...CODE.filter(there))(),
    unused: program('knip', '--config', 'build/rules/knip.json', '--no-progress'),
    'unused crates': rust('shear'),
    licences: licenceFaults,
    'known holes': knownHoles,
    secrets: secretFaults,
    commits: () => rangeFaults(`${baseOf()}..HEAD`),
  },
  notes: () => [...secretNotes(), ...holeNotes()],
};

const forTests = (job: Job): Stage[] => {
  let results: Result[] = [];
  return [
    {
      name: 'Only tests, and all of them',
      checks: { scope: () => scopeFaults(job), 'every rule has its test': () => missingTests(job) },
    },
    shape,
    order,
    {
      name: 'Each test fails now, and for the right reason',
      notes: () => otherRunners(job),
      checks: {
        tests: () => {
          results = runVitest(job.packet.tests);
          return tooEarly(job, results);
        },
      },
    },
  ];
};
const failed = (results: Result[]): string[] =>
  results.filter((r) => r.status === 'fail').map((r) => `${r.id}: ${(r.why ?? '').slice(0, 1500)}`);
/** What a checker finds stops no checker, but it opens the packet again. So the gate names each one. */
const testsOf = (job: Job): Stage => {
  let results: Result[] = [];
  return {
    name: `The tests of ${job.packet.id}`,
    checks: {
      rules: () => {
        results = runVitest(job.packet.tests);
        writeResults(job, results);
        return [...missingTests(job), ...(job.kind === 'check' ? [] : failed(results))];
      },
      'second look': () => (job.kind === 'check' ? lookFaults(job) : []),
    },
    notes: () =>
      job.kind === 'check'
        ? results.flatMap((r) => r.failing ?? []).map((test) => `fails, so ${job.packet.id} opens again: ${test}`)
        : [],
  };
};
const rustTests = (folders: string[]): string[] =>
  folders
    .map((folder) => `${folder}/Cargo.toml`)
    .filter(there)
    .flatMap((path) => {
      const ran = run('cargo', ['test', '--locked', '--manifest-path', path]);
      return ran.ok ? [] : [`${path}: ${ran.out.slice(-6000)}`];
    });

const forCode = (job: Job): Stage[] => [
  shape,
  order,
  { name: 'Only your folders', checks: { scope: () => scopeFaults(job) } },
  {
    name: 'Unit tests of what changed, and of what uses it',
    checks: { units: () => unitFaults(job), rust: () => rustTests([...job.packet.owns, job.packet.tests]) },
  },
  testsOf(job),
  {
    name: 'Pictures and movements',
    checks: {
      pictures: () => {
        const faults = pictureFaults(job);
        writeResults(job, pictureResults());
        return faults;
      },
    },
    notes: () => pictureNotes(job),
  },
  {
    name: 'Broken on purpose',
    checks: { mutations: () => mutationFaults(job) },
    notes: () => mutationNotes(job),
  },
];
const LEAST_TRIED = 8;
const lookFaults = ({ packet }: Job): string[] => {
  const path = `${packet.tests}/found/LOOK.md`;
  if (!there(path)) return [`${path} is missing. Write what you tried, with the command`];
  const tried = new Set(
    read(path)
      .split('\n')
      .filter((l) => /^(-|\d+\.) .*`[^`]+`/.test(l))
      .map((line) => line.replace(/^(-|\d+\.)\s+/, '').trim()),
  ).size;
  return tried >= LEAST_TRIED
    ? []
    : [`${path} names ${tried} things you tried with their command. ${LEAST_TRIED} are the least`];
};

const runStage = async ({ name, checks, notes }: Stage): Promise<boolean> => {
  const from = performance.now();
  const ran = await Promise.all(
    Object.entries(checks).map(async ([label, check]) => ({ label, faults: await check() })),
  );
  const bad = ran.filter((r) => r.faults.length);
  const time = `${((performance.now() - from) / 1000).toFixed(1)} s`;
  const said = notes?.() ?? [];
  process.stdout.write(`${bad.length ? 'NO  ' : 'ok  '}${name}  ${time}${said.length ? ', but' : ''}\n`);
  for (const note of said) process.stdout.write(`    ${note}\n`);
  for (const { label, faults } of bad) process.stdout.write(`\n  ${label}\n  - ${faults.join('\n  - ')}\n`);
  return !bad.length;
};

const stagesFor = (name: string | undefined): Stage[] => {
  if (!name)
    return [
      shape,
      order,
      { name: 'Unit tests', checks: { units: program('vitest', 'run', 'packages', 'services', 'apps', 'products') } },
    ];
  const job = findJob(name);
  return job.kind === 'tests' ? forTests(job) : forCode(job);
};
const name = process.argv[2];
// A job's branch never holds made files, so the gate makes them for itself first. Main must hold them, and the gate for main looks.
if (name) await makeAll();
let isGood = true;
for (const stage of stagesFor(name)) {
  isGood = await runStage(stage);
  if (!isGood) break;
}
process.stdout.write(
  isGood ? `\n${name ?? 'The repo'} is green.\n` : '\nStopped. Mend that first, then run it again.\n',
);
process.exitCode = isGood ? 0 : 1;
