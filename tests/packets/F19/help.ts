// A small copy of this repo beside a bare remote, both thrown away after the test. Each test plants something and runs the real tools on it.
// The tools, the plan and the rules are the real ones. The packages are made up, so these tests stay the same while the repo grows.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, vi } from 'vitest';
import { PACKAGES } from './packages.ts';

export const HERE = join(dirname(fileURLToPath(import.meta.url)), '../../..');
export type Files = Record<string, string>;
export type Said = { ok: boolean; out: string };
export type Env = Record<string, string>;
export type Person = { name: string; mail: string };
export const MEERA: Person = { name: 'Meera Rao', mail: 'meera@example.com' };
export const ARJUN: Person = { name: 'Arjun Nair', mail: 'arjun@example.com' };
export const BOT: Person = { name: 'wiglaf-merge[bot]', mail: 'merge@wiglaf.invalid' };

vi.setConfig({ testTimeout: 80_000, hookTimeout: 60_000, maxConcurrency: 6 });
const made: string[] = [];
afterAll(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
});
const newFolder = (): string => {
  const folder = mkdtempSync(join(tmpdir(), 'wiglaf-f19-'));
  made.push(folder);
  return folder;
};

/** Nothing of the machine comes along: no key, no token, no branch name, and nobody's git settings. CI sets all of those. */
const CLEAN: Env = {
  HOME: process.env.HOME ?? '',
  LANG: 'C.UTF-8',
  NO_COLOR: '1',
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_SYSTEM: '/dev/null',
  GIT_TERMINAL_PROMPT: '0',
  RUSTUP_AUTO_INSTALL: '0',
};
export const json = (value: unknown): string => `${JSON.stringify(value, null, 1)}\n`;
const put = (folder: string, files: Files): void => {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), body);
  }
};
const gitIn = (cwd: string, args: string[], env: Env = {}): Said => {
  const done = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1e8,
    env: { ...CLEAN, PATH: process.env.PATH ?? '', ...env },
  });
  return { ok: done.status === 0, out: `${done.stdout}${done.stderr}`.trim() };
};

/** What the throwaway repo doesn't need: the heavy drawings, and everything that isn't the plan or a tool. */
const LEFT_OUT = /^(design\/.+\/|apps\/|services\/|packages\/|products\/|crates\/|tests\/|deploy\/(?!\.env\.example))/;
const KEPT = /^tests\/package\.json$|^packages\/billing\/plans\.json$/;
const fill = (root: string): void => {
  const known = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], {
    cwd: HERE,
    encoding: 'utf8',
    maxBuffer: 1e8,
  });
  for (const path of known.split('\n').filter((p) => p && (KEPT.test(p) || !LEFT_OUT.test(p)))) {
    if (existsSync(join(HERE, path))) cpSync(join(HERE, path), join(root, path));
  }
  put(root, { ...PACKAGES, 'build/ledger.json': json({ merged: [] }) });
  for (const folder of ['node_modules', 'tests/node_modules'])
    spawnSync('ln', ['-s', join(HERE, folder), join(root, folder)]);
};
/** Programs that this machine may not have, or that would ask the net. They find nothing wrong. */
const FAKES: Files = {
  pnpm: "process.stdout.write('{}');",
  cargo: '',
  gitleaks: '',
  gh: "process.stdout.write('success\\n');",
};
let template: string | undefined;
const makeTemplate = (): string => {
  const top = newFolder();
  const root = join(top, 'repo');
  mkdirSync(root);
  fill(root);
  gitIn(root, ['init', '-q', '-b', 'main']);
  put(root, { '.git/info/exclude': 'node_modules\n' });
  gitIn(root, ['config', 'user.name', MEERA.name]);
  gitIn(root, ['config', 'user.email', MEERA.mail]);
  const gen = spawnSync(process.execPath, ['tools/gen/main.ts'], { cwd: root, encoding: 'utf8' });
  if (gen.status !== 0) throw new Error(`The small repo can't be made: ${gen.stdout}${gen.stderr}`);
  gitIn(root, ['add', '-A']);
  gitIn(root, ['commit', '-q', '-m', 'A small repo']);
  gitIn(top, ['clone', '-q', '--bare', 'repo', 'remote.git']);
  gitIn(root, ['remote', 'add', 'origin', '../remote.git']);
  gitIn(root, ['fetch', '-q', 'origin']);
  for (const [name, body] of Object.entries(FAKES)) fake(top, name, body);
  return top;
};
const fake = (top: string, name: string, body: string): void => {
  put(join(top, 'programs'), { [name]: `#!${process.execPath}\n${body}\n`, 'package.json': '{ "type": "commonjs" }' });
  chmodSync(join(top, 'programs', name), 0o755);
};

export type Work = { from?: string; message?: string; who?: Person; committer?: Person };
export class Repo {
  readonly top: string;
  readonly root: string;
  readonly remote: string;

  constructor(other?: Repo) {
    template ??= makeTemplate();
    this.top = newFolder();
    spawnSync('cp', ['-a', `${other?.top ?? template}/.`, this.top]);
    this.root = join(this.top, 'repo');
    this.remote = other?.remote ?? join(this.top, 'remote.git');
    if (other) this.git('remote', 'set-url', 'origin', this.remote);
  }

  write(files: Files): this {
    put(this.root, files);
    return this;
  }
  read(path: string): string {
    return readFileSync(join(this.root, path), 'utf8');
  }
  has(path: string): boolean {
    return existsSync(join(this.root, path));
  }
  remove(...paths: string[]): this {
    for (const path of paths) rmSync(join(this.root, path), { recursive: true });
    return this;
  }
  fake(name: string, body: string): this {
    fake(this.top, name, body);
    return this;
  }
  tryGit(args: string[], env: Env = {}): Said {
    return gitIn(this.root, args, env);
  }
  git(...args: string[]): string {
    const said = gitIn(this.root, args);
    if (!said.ok) throw new Error(`git ${args.join(' ')}: ${said.out}`);
    return said.out;
  }
  /** Commits everything as this person, past every hook, as someone with bad will would. */
  commit({ message = 'Some work\n\nK12-build', who = MEERA, committer = who }: Work = {}): string {
    this.git('add', '-A');
    const said = this.tryGit(['commit', '-q', '--no-verify', '--allow-empty', '--cleanup=verbatim', '-m', message], {
      GIT_AUTHOR_NAME: who.name,
      GIT_AUTHOR_EMAIL: who.mail,
      GIT_COMMITTER_NAME: committer.name,
      GIT_COMMITTER_EMAIL: committer.mail,
    });
    if (!said.ok) throw new Error(said.out);
    return this.git('rev-parse', 'HEAD');
  }
  /** A branch from main with one commit, pushed, and the folder is on it afterwards. */
  branch(name: string, change: Files | ((repo: Repo) => void), work: Work = {}): { name: string; sha: string } {
    this.git('checkout', '-q', '-B', name, work.from ?? 'origin/main');
    if (typeof change === 'function') change(this);
    else this.write(change);
    const sha = this.commit(work);
    this.git('push', '-q', '-f', 'origin', `HEAD:refs/heads/${name}`);
    return { name, sha };
  }
  /** A change that is on main already before the job starts. */
  onMain(files: Files): this {
    this.git('checkout', '-q', 'main');
    this.write(files).commit({ message: 'Came in before' });
    this.git('push', '-q', 'origin', 'main');
    return this;
  }
  /** As CI finds it: on the newest main, with nothing lying about. */
  backToMain(): this {
    this.git('fetch', '-q', '--prune', 'origin');
    this.git('checkout', '-q', '-f', '-B', 'main', 'origin/main');
    return this;
  }
  onRemote(...args: string[]): string {
    const said = gitIn(this.remote, args);
    if (!said.ok) throw new Error(`git ${args.join(' ')}: ${said.out}`);
    return said.out;
  }
  branches(): string[] {
    return this.onRemote('for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads').split('\n');
  }
  node(args: string[], env: Env = {}): Promise<Said> {
    return new Promise((resolve) => {
      const path = `${join(this.top, 'programs')}:${process.env.PATH ?? ''}`;
      const child = spawn(process.execPath, args, { cwd: this.root, env: { ...CLEAN, PATH: path, ...env } });
      let out = '';
      child.stdout.on('data', (part: Buffer) => {
        out += part.toString();
      });
      child.stderr.on('data', (part: Buffer) => {
        out += part.toString();
      });
      child.on('close', (code) => resolve({ ok: code === 0, out }));
    });
  }
  /** `pnpm gate <job>`, the whole of it. */
  gate(job: string): Promise<Said> {
    return this.node(['tools/gate/main.ts', job], { GATE_BASE: 'origin/main' });
  }
}
