// Small throwaway repos for the tests of F01. Each test makes one, plants a fault in it and runs the real tool on it.
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll } from 'vitest';

export const HERE = join(dirname(fileURLToPath(import.meta.url)), '../../..');
export type Files = Record<string, string>;
export type Said = { ok: boolean; out: string };
export type Env = Record<string, string>;

const made: string[] = [];
afterAll(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const ME: Env = {
  GIT_AUTHOR_NAME: 'Meera Rao',
  GIT_AUTHOR_EMAIL: 'meera@example.com',
  GIT_COMMITTER_NAME: 'Meera Rao',
  GIT_COMMITTER_EMAIL: 'meera@example.com',
};
/** A program that no test asked for says no. So nothing here ever reaches npm, RustSec or any other service. */
const NOT_PLANNED = "process.stderr.write('this test has no such program'); process.exit(9);";

const start = (program: string, args: string[], cwd: string, env: Env): Said => {
  const done = spawnSync(program, args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1e8,
    env: { ...process.env, CI: '', GATE_BASE: 'origin/main', NO_COLOR: '1', RUSTUP_AUTO_INSTALL: '0', ...ME, ...env },
  });
  return { ok: done.status === 0, out: `${done.stdout ?? ''}${done.stderr ?? ''}${done.error ?? ''}` };
};

/** Does this machine have the program, without getting it from anywhere? */
export const machineHas = (program: string, ...args: string[]): boolean => start(program, args, tmpdir(), {}).ok;

const put = (folder: string, files: Files): void => {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), body);
  }
};

export class Repo {
  readonly root: string;
  readonly #programs: string;

  constructor(files: Files = {}) {
    const top = mkdtempSync(join(tmpdir(), 'wiglaf-f01-'));
    made.push(top);
    this.root = join(top, 'repo');
    this.#programs = join(top, 'programs');
    put(this.root, { '.gitignore': 'node_modules/\ntarget/\n', ...files });
    this.git('init', '-q', '-b', 'main');
    for (const name of ['pnpm', 'cargo', 'gitleaks']) this.fake(name, NOT_PLANNED);
  }

  write(files: Files): this {
    put(this.root, files);
    return this;
  }
  read(path: string): string {
    return readFileSync(join(this.root, path), 'utf8');
  }
  /** Changes one piece of a file, and says so when that piece isn't there. */
  swap(path: string, from: string, to: string): this {
    const old = this.read(path);
    if (!old.includes(from)) throw new Error(`${path} has no "${from}"`);
    return this.write({ [path]: old.replace(from, to) });
  }
  remove(path: string): this {
    rmSync(join(this.root, path), { recursive: true });
    return this;
  }
  /** Takes the real file or folder of this repo, so the test runs with the real settings. */
  take(...paths: string[]): this {
    for (const path of paths) cpSync(join(HERE, path), join(this.root, path), { recursive: true });
    return this;
  }
  link(path: string, to: string): this {
    mkdirSync(dirname(join(this.root, path)), { recursive: true });
    symlinkSync(to, join(this.root, path));
    return this;
  }
  /** A program of that name made of a few lines of JavaScript, found before the machine's own. */
  fake(name: string, body: string): this {
    put(this.#programs, { [name]: `#!/usr/bin/env node\n${body}\n`, 'package.json': '{ "type": "commonjs" }' });
    chmodSync(join(this.#programs, name), 0o755);
    return this;
  }
  /** Lets the machine's own program through again. */
  real(name: string): this {
    rmSync(join(this.#programs, name));
    return this;
  }
  git(...args: string[]): string {
    const said = start('git', ['-c', 'core.hooksPath=/dev/null', ...args], this.root, {});
    if (!said.ok) throw new Error(`git ${args.join(' ')}: ${said.out}`);
    return said.out;
  }
  commit(message: string): this {
    this.git('add', '-A');
    this.git('commit', '-q', '-m', message);
    return this;
  }
  #run(program: string, args: string[], env: Env): Said {
    const path = `${this.#programs}:${process.env.PATH ?? ''}`;
    return start(program, args, this.root, { PATH: path, REPO_ROOT: this.root, ...env });
  }
  /** One of the checks in tools/repo, as `pnpm check:...` runs it. */
  tool(name: string, env: Env = {}, ...args: string[]): Said {
    return this.#run(process.execPath, [join(HERE, 'tools/repo', `${name}.ts`), ...args], env);
  }
  /** `pnpm gate` for the whole repo. */
  gate(env: Env = {}): Said {
    return this.#run(process.execPath, [join(HERE, 'tools/gate/main.ts')], env);
  }
  /** A program from node_modules/.bin, such as biome. */
  bin(name: string, ...args: string[]): Said {
    return this.#run(join(HERE, 'node_modules/.bin', name), args, {});
  }
  /** A program of the machine, such as cargo. */
  program(name: string, ...args: string[]): Said {
    return this.#run(name, args, {});
  }
  /** Biome, exactly as the gate runs it. */
  lint(): Said {
    return this.bin('biome', 'check', '--error-on-warnings', '--max-diagnostics=40', '.');
  }
}

export const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
export const lines = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('\n');

/** A fake program that prints this and ends with this code. */
export const prints = (value: unknown, code = 0): string =>
  `process.stdout.write(${JSON.stringify(typeof value === 'string' ? value : JSON.stringify(value))}); process.exitCode = ${code};`;

/** What the gate said under one of its checks, such as "clippy". Empty when that check found nothing. */
export const under = (check: string, out: string): string => {
  const from = out.indexOf(`\n  ${check}\n`);
  return from < 0 ? '' : (out.slice(from + check.length + 4).split(/\n\n {2}[\w ]+\n {2}- /)[0] ?? '');
};

/** A whole small repo on which every check of `pnpm gate` is green. Its pnpm and cargo are fakes that find nothing. */
export const greenRepo = (): Repo => {
  const repo = new Repo({
    'build/stack.json': json({
      runtimes: { node: '26.15.1', pnpm: '12.31.0', rust: '1.100.1', rustEdition: '2024' },
      images: {},
      web: {},
      server: { zod: '4.6.7' },
      phone: {},
      tools: {},
      rust: { serde: '1.0.230' },
      pnpm: { overrides: {}, ignoredOptionalDependencies: [] },
    }),
    'build/rules/ignores.json': '{ "most": 0, "places": [] }\n',
    'package.json': json({ name: 'small', private: true, type: 'module', packageManager: 'pnpm@12.31.0' }),
    '.node-version': '26.15.1\n',
    'rust-toolchain.toml': '[toolchain]\nchannel = "1.100.1"\n',
    'pnpm-lock.yaml': "lockfileVersion: '9.0'\n\nimporters:\n\n  .: {}\n",
    'Cargo.toml':
      '[workspace]\nresolver = "3"\nmembers = [\n  "crates/core",\n]\n\n[workspace.package]\nedition = "2024"\n\n[workspace.dependencies]\n# versions: from build/stack.json\n# end of versions\n',
    'crates/core/Cargo.toml': '[package]\nname = "core-of-ours"\nversion = "0.0.0"\nedition.workspace = true\n',
    'crates/core/src/lib.rs': '/// Twice as much.\npub fn twice(a: u32) -> u32 {\n    a * 2\n}\n',
    'Cargo.lock': 'version = 4\n\n[[package]]\nname = "core-of-ours"\nversion = "0.0.0"\n',
    'tests/package.json': json({ name: '@app/tests', private: true, type: 'module', dependencies: {} }),
    'deploy/.env.example': 'PORT=\n',
    'UPSTREAM.md': readFileSync(join(HERE, 'UPSTREAM.md'), 'utf8').replace(
      /\n## [\s\S]*/,
      '\nNothing has been copied yet.\n',
    ),
    'tools/small/main.ts': "import { half } from './half.ts';\n\nprocess.stdout.write(String(half(4)));\n",
    'tools/small/half.ts': 'export const half = (a: number): number => a / 2;\n',
  });
  repo.take('biome.json', 'tsconfig.json', 'build/rules/jscpd.json', 'build/rules/knip.json', 'build/rules/layers.cjs');
  repo.take('build/rules/licences.json', 'build/rules/clippy.toml');
  repo.link('node_modules/@types', join(HERE, 'node_modules/@types'));
  repo.fake('pnpm', prints({})).fake('cargo', '');
  repo.tool('stack', {}, '--write');
  return repo.commit('A small repo');
};
