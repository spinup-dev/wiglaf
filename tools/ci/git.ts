// What the gate's helpers in CI share: git, the names of branches, and the merge of one job. It runs no code of any branch.
import { spawnSync } from 'node:child_process';
import { BOT } from '../../build/lib.mjs';
import { ROOT, run } from '../repo/run.ts';

const AS_BOT = {
  GIT_AUTHOR_NAME: BOT.name,
  GIT_AUTHOR_EMAIL: BOT.mail,
  GIT_COMMITTER_NAME: BOT.name,
  GIT_COMMITTER_EMAIL: BOT.mail,
};
type Said = { ok: boolean; out: string };
export const tryGit = (args: string[], env: Record<string, string> = {}): Said => {
  const done = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 1e9,
    env: { ...process.env, ...AS_BOT, ...env },
  });
  return { ok: done.status === 0, out: (done.status === 0 ? done.stdout : `${done.stdout}${done.stderr}`).trim() };
};
export const git = (...args: string[]): string => {
  const said = tryGit(args);
  if (!said.ok) throw new Error(`git ${args.join(' ')}: ${said.out}`);
  return said.out;
};

/** A branch that someone handed in: ready/K05-build, or plan/split-k01 for a change of the plan. */
export type Ready = { name: string; sha: string };
export const READY = 'ready/';
export const PLAN = 'plan/';
export const isPlan = (branch: Ready): boolean => branch.name.startsWith(PLAN);
/** 'ready/K05-build' is the job K05-build. */
export const jobOf = (branch: Ready): string => branch.name.slice(READY.length);
export const readyBranches = (): Ready[] =>
  git('ls-remote', '--heads', 'origin', `refs/heads/${READY}*`, `refs/heads/${PLAN}*`)
    .split('\n')
    .filter(Boolean)
    .map((line) => ({ sha: line.slice(0, 40), name: line.split('refs/heads/')[1] ?? '' }));

/** Puts a branch on top as one commit, under the name of the person who wrote it, with a message of our own. Nothing happens when it clashes. */
export const mergeOne = (branch: Ready, title: string): string | undefined => {
  const merged = tryGit(['merge', '--squash', '--no-commit', branch.sha]);
  if (!merged.ok) {
    git('reset', '-q', '--hard', 'HEAD');
    return `it clashes with what came in before: ${merged.out.split('\n').find((l) => l.startsWith('CONFLICT')) ?? merged.out.slice(0, 300)}`;
  }
  if (tryGit(['diff', '--cached', '--quiet']).ok) return 'it changes nothing';
  const [name = BOT.name, mail = BOT.mail] = git('log', '-1', '--format=%an%n%ae', branch.sha).split('\n');
  const head = isPlan(branch) ? `The plan: ${branch.name.slice(PLAN.length)}` : `${jobOf(branch)}: ${title}`;
  const made = tryGit(['commit', '-q', '-m', head], { GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: mail });
  return made.ok ? undefined : made.out;
};

/** Green means that the gate's own run said so for exactly this commit. A branch says nothing about itself. */
export const isGreen = (branch: Ready): boolean => {
  const where = `repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/gate.yml/runs?head_sha=${branch.sha}&branch=${encodeURIComponent(branch.name)}&event=push&per_page=10`;
  const asked = run('gh', ['api', where, '--jq', '.workflow_runs[0].conclusion']);
  // No answer isn't a no: taken for one, the same work would go round and round.
  if (!asked.ok) throw new Error(`GitHub didn't say whether ${branch.name} is green: ${asked.out.slice(-300)}`);
  return asked.data.trim() === 'success';
};
/** Takes a branch away, unless someone has handed in something newer under the same name. */
export const deleteBranch = ({ name, sha }: Ready): void =>
  void tryGit(['push', '-q', `--force-with-lease=refs/heads/${name}:${sha}`, 'origin', `:refs/heads/${name}`]);
