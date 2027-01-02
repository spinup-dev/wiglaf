// What a job may change: GAT-1. A test writer only tests, a builder only the packet's folders, a checker only what it found.
import { ownerOf } from '../../build/lib.mjs';
import { listed, read as readText, run, there } from '../repo/run.ts';
import { changedFiles, isCommitted, type Job } from './job.ts';
import { newManifestFaults } from './new-manifest.ts';

const inside = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);
/** Whole files that pnpm gen, pnpm install or the merge bot writes. build/hooks/pre-commit keeps the same ones out of a commit. */
const isMade = (path: string): boolean =>
  new RegExp(readText('build/rules/made.txt').trim().split('\n').join('|')).test(path);
/** Files with a part that pnpm gen writes, and a part written by hand. */
const PARTLY = new Set(['Cargo.toml', 'tests/package.json', 'deploy/.env.example']);
const FROZEN = /^(design|contracts|spec|build)\/|^(SPEC|AGENTS|START|CLAUDE)\.md$|^\.claude\//;
/** pnpm also reads package.yaml and package.json5, and a Mac takes Package.json for package.json. */
const MANIFEST = /(^|\/)(package\.(json5?|yaml)|Cargo\.toml)$/i;

/** A line from stack.json may be added to the package.json or Cargo.toml that a folder of the packet is in. Nothing may be taken out. */
const onlyAddsPackages = (path: string, job: Job): boolean => {
  const folder = path.replace(MANIFEST, '');
  const isMine = job.kind === 'build' ? job.packet.owns.some((own) => inside(own, folder)) : folder === 'tests';
  if (!isMine || !folder) return false;
  const lines = run('git', ['diff', '-U0', job.base, '--', path])
    .data.split('\n')
    .filter((l) => /^[+-](?![+-])/.test(l));
  const added = lines.filter((l) => l[0] === '+').map((l) => l.slice(1).trim().replace(/,$/, ''));
  const gone = lines.filter((l) => l[0] === '-').map((l) => l.slice(1).trim().replace(/,$/, ''));
  const isPackage = (l: string) =>
    /^"[^"]+": "(catalog:\w+|workspace:\*)"$|^[\w-]+(\.workspace = true| = \{ workspace = true[^}]*\})$|^"(dev)?[dD]ependencies": \{\}?$|^\[(dev-)?dependencies\]$|^[{}]*$/.test(
      l,
    );
  // A package that was there stays there. Only an empty list may go, to make room for one with something in it.
  const isEmpty = (l: string) => /^"(dev)?[dD]ependencies": \{\}$|^[{}]*$/.test(l);
  return gone.every((l) => added.includes(l) || isEmpty(l)) && added.every((l) => gone.includes(l) || isPackage(l));
};

export const mayChange = (path: string, job: Job): boolean => {
  const { packet, kind, packets } = job;
  if (kind === 'tests') return inside(path, packet.tests) && !inside(path, `${packet.tests}/found`);
  if (kind === 'check') return inside(path, `${packet.tests}/found`);
  const isOnce = (packet.once ?? []).some((pattern) =>
    new RegExp(`^${pattern.replaceAll('.', '\\.').replaceAll('*', '[^/]+')}(/|$)`).test(path),
  );
  return (
    isOnce ||
    (ownerOf(path, packets) === packet.id &&
      (packet.owns.some((own) => inside(path, own)) || (packet.owns.includes('/*') && !path.includes('/'))))
  );
};

const foreign = (path: string, job: Job): string =>
  `${path} isn't yours: it belongs to ${path.startsWith('tests/') ? 'the test writer or the checker' : ownerOf(path, job.packets)}`;
/** Cargo runs a build.rs beside a Cargo.toml also when that doesn't name it. */
const buildScript = (path: string): string[] => {
  const script = path.replace(/Cargo\.toml$/, 'build.rs');
  return script !== path && there(script) ? [`${script} is a build script. A new crate may not have one`] : [];
};
/** A manifest that main has only gets packages. A new one may be made where the packet may make files, and says no more than it has to. */
const manifestFaults = (path: string, job: Job): string[] => {
  if (listed('ls-tree', '--name-only', job.base, '--', path).length)
    return onlyAddsPackages(path, job) ? [] : [foreign(path, job)];
  if (job.kind !== 'build' || !mayChange(path, job)) return [foreign(path, job)];
  return [...newManifestFaults(path), ...buildScript(path)];
};

/** Why this file may not change in this job. Nothing when it may. */
const faultsOf = (path: string, job: Job): string[] => {
  if (isMade(path)) return [`${path} is made by pnpm gen or the merge bot. Leave it out of your commits`];
  const isPlan = FROZEN.test(path) && !job.packet.owns.some((own) => inside(path, own));
  if (isPlan)
    return [`${path} is part of the plan. Nobody changes it in a job: node build/next.mjs ask ${job.packet.id} "..."`];
  if (MANIFEST.test(path)) return manifestFaults(path, job);
  return mayChange(path, job) ? [] : [foreign(path, job)];
};
/** A link could lead out of a folder, and the merge bot would write through it. Nobody needs one. */
const linkFaults = (job: Job): string[] =>
  changedFiles(job.base)
    .filter((file) => file.isLink)
    .map(({ path }) => `${path} is a link to another file. Put the file itself there`);

export const scopeFaults = (job: Job): string[] => {
  const inCommit = isCommitted(job.base);
  const faults = changedFiles(job.base)
    .filter(({ path }) => inCommit(path) || !(isMade(path) || PARTLY.has(path)))
    .flatMap(({ path }) => faultsOf(path, job));
  return [...faults, ...linkFaults(job)];
};
