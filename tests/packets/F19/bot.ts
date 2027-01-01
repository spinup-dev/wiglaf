// The two halves of the merge bot, run as .github/workflows/merge.yml runs them: in a folder on the newest main, as the bot.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { BOT, type Env, type Files, json, Repo, type Said } from './help.ts';

export type Ready = { name: string; sha: string };
export type Line = { id: string; status: string; packet: string };
export type Group = { main: string; good: Ready[]; bad: { name: string; why: string }[]; reopen: string[] };
/** What the first half leaves for the second. `made` and `beside` are files in its folder. */
export type Handed = Partial<Group> & { lines?: Line[]; made?: Files; beside?: Files; env?: Env };

export const KEY = 'the-key-of-the-score';
const AS_BOT: Env = {
  GIT_COMMITTER_NAME: BOT.name,
  GIT_COMMITTER_EMAIL: BOT.mail,
  GIT_AUTHOR_NAME: BOT.name,
  GIT_AUTHOR_EMAIL: BOT.mail,
};
export const folderOf = (repo: Repo): string => join(repo.top, 'group');

const hand = (repo: Repo, { lines = [], made = {}, beside = {}, ...group }: Handed): void => {
  const all: Group = { main: repo.git('rev-parse', 'origin/main'), good: [], bad: [], reopen: [], ...group };
  const files: Files = {
    ...Object.fromEntries(Object.entries(made).map(([path, body]) => [`made/${path}`, body])),
    ...beside,
    'results.jsonl': lines.map((line) => `${JSON.stringify(line)}\n`).join(''),
    'group.json': json(all),
  };
  rmSync(folderOf(repo), { recursive: true, force: true });
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(folderOf(repo), path)), { recursive: true });
    writeFileSync(join(folderOf(repo), path), body);
  }
};
/** The second half, with what a test hands it. */
export const land = (repo: Repo, { env = {}, ...handed }: Handed): Promise<Said> => {
  repo.backToMain();
  hand(repo, handed);
  return landWhatIsThere(repo, env);
};
/** The second half, with what the first one left. */
export const landWhatIsThere = (repo: Repo, env: Env = {}): Promise<Said> => {
  repo.backToMain();
  return repo.node(['tools/ci/land.ts', folderOf(repo)], { ...AS_BOT, ...env });
};

/** In place of the whole gate, which takes seconds: it fails when a file in planted/ says that another one may not be there. */
const QUICK_GATE = `import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';

const planted = existsSync('planted') ? readdirSync('planted') : [];
appendFileSync(process.env.RUNS ?? '', planted.join(' ') + '\\n');
const clashes = planted.filter((name) => existsSync('planted/' + readFileSync('planted/' + name, 'utf8').trim()));
const ran = [['tools/gen/main.ts', '--check'], ['tools/repo/packages.ts']].map((args) => spawnSync(process.execPath, args, { encoding: 'utf8' }));
const bad = ran.filter((r) => r.status !== 0);
process.stdout.write([...clashes.map((name) => name + ' is broken'), ...bad.map((r) => r.stdout + r.stderr)].join('\\n'));
process.exitCode = clashes.length || bad.length ? 1 : 0;
`;
const NEVER = 'no-such-file\n';
/** Work that's fine, or that breaks as soon as the file of this other job is there too. */
export const planted = (job: string, breaksWith?: string): Files => ({ [`planted/${job}`]: breaksWith ?? NEVER });
export const quickRepo = (files: Files = {}): Repo => new Repo().onMain({ 'tools/gate/main.ts': QUICK_GATE, ...files });

export type Grouped = Said & { group: Group; lines: Line[]; runs: string[]; output: string };
/** The first half. */
export const together = async (repo: Repo): Promise<Grouped> => {
  repo.backToMain();
  const [runs, output] = [join(repo.top, 'runs.txt'), join(repo.top, 'output.txt')];
  for (const path of [runs, output]) writeFileSync(path, '');
  const env = { GITHUB_REPOSITORY: 'somebody/small', GITHUB_OUTPUT: output, GH_TOKEN: 'none', RUNS: runs };
  const said = await repo.node(['tools/ci/group.ts', folderOf(repo)], env);
  if (!said.ok) throw new Error(`The first half broke off: ${said.out.slice(-1500)}`);
  const read = (path: string) => readFileSync(path, 'utf8');
  const list = read(join(folderOf(repo), 'results.jsonl'))
    .split('\n')
    .filter(Boolean);
  return {
    ...said,
    group: JSON.parse(read(join(folderOf(repo), 'group.json'))) as Group,
    lines: list.map((line) => JSON.parse(line) as Line),
    runs: read(runs).split('\n').slice(0, -1),
    output: read(output),
  };
};
