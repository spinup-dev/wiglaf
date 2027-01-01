// What a job may change: GAT-1. A test writer only tests, a builder only the packet's folders, a checker only what it found.
import { ownerOf } from '../../build/lib.mjs';
import { run } from '../repo/run.ts';
import { changedFiles, type Job } from './job.ts';

const inside = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);
const MADE =
  /(^|\/)generated(\/|\.)|^(pnpm-lock\.yaml|Cargo\.lock|UPSTREAM\.md|build\/(ledger\.json|results\.jsonl|PROGRESS\.md))$/;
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
  return gone.every((l) => added.includes(l) || isPackage(l)) && added.every((l) => gone.includes(l) || isPackage(l));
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
  if (MADE.test(path)) return `${path} is made by pnpm gen or the merge bot. Leave it out of your commits`;
  const isPlan = FROZEN.test(path) && !job.packet.owns.some((own) => inside(path, own));
  if (isPlan)
    return `${path} is part of the plan. Nobody changes it in a job: node build/next.mjs ask ${job.packet.id} "..."`;
  if (mayChange(path, job) || (MANIFEST.test(path) && onlyAddsPackages(path, job))) return undefined;
  return `${path} isn't yours: it belongs to ${path.startsWith('tests/') ? 'the test writer or the checker' : ownerOf(path, job.packets)}`;
};
export const scopeFaults = (job: Job, changed = changedFiles(job.base)): string[] =>
  changed.flatMap(({ path }) => faultOf(path, job) ?? []);
