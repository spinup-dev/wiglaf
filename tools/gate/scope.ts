// What a job may change: GAT-1. A test writer only tests, a builder only the packet's folders, a checker only what it found.
import { ownerOf } from '../../build/lib.mjs';
import { read as readText, run } from '../repo/run.ts';
import { changedFiles, isCommitted, type Job } from './job.ts';

const inside = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);
/** Whole files that pnpm gen, pnpm install or the merge bot writes. build/hooks/pre-commit keeps the same ones out of a commit. */
const isMade = (path: string): boolean =>
  new RegExp(readText('build/rules/made.txt').trim().split('\n').join('|')).test(path);
/** Files with a part that pnpm gen writes, and a part written by hand. */
const PARTLY = new Set(['Cargo.toml', 'tests/package.json', 'deploy/.env.example']);
const FROZEN = /^(design|contracts|spec|build)\/|^(SPEC|AGENTS|START|CLAUDE)\.md$|^\.claude\//;
const MANIFEST = /(^|\/)(package\.json|Cargo\.toml)$/;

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

const mayChange = (path: string, job: Job): boolean => {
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

/** Why this file may not change in this job, or nothing when it may. */
const faultOf = (path: string, job: Job): string | undefined => {
  if (isMade(path)) return `${path} is made by pnpm gen or the merge bot. Leave it out of your commits`;
  const isPlan = FROZEN.test(path) && !job.packet.owns.some((own) => inside(path, own));
  if (isPlan)
    return `${path} is part of the plan. Nobody changes it in a job: node build/next.mjs ask ${job.packet.id} "..."`;
  if (mayChange(path, job) || (MANIFEST.test(path) && onlyAddsPackages(path, job))) return undefined;
  return `${path} isn't yours: it belongs to ${path.startsWith('tests/') ? 'the test writer or the checker' : ownerOf(path, job.packets)}`;
};
/** A link could lead out of a folder, and the merge bot would write through it. Nobody needs one. */
const linkFaults = (job: Job): string[] =>
  run('git', ['diff', '--raw', '--no-renames', job.base])
    .data.split('\n')
    .filter((line) => /^:\d+ 120000 /.test(line))
    .map((line) => `${line.split('\t')[1]} is a link to another file. Put the file itself there`);

export const scopeFaults = (job: Job): string[] => {
  const inCommit = isCommitted(job.base);
  const faults = changedFiles(job.base)
    .filter(({ path }) => inCommit(path) || !(isMade(path) || PARTLY.has(path)))
    .flatMap(({ path }) => faultOf(path, job) ?? []);
  return [...faults, ...linkFaults(job)];
};
