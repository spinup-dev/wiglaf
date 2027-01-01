import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The top folder of the repo. A test points ROOT at a small made-up repo of its own. */
export const ROOT = process.env.REPO_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '../..');
const TOOLS = join(dirname(fileURLToPath(import.meta.url)), '../..');

export const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
export const readJson = <T>(path: string): T => JSON.parse(read(path)) as T;
export const there = (path: string): boolean => existsSync(join(ROOT, path));

/** Every file git knows or would take in, so nothing in node_modules or dist. */
export const files = (pattern: RegExp): string[] =>
  execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e9 })
    .split('\n')
    .filter((path) => pattern.test(path) && there(path));

export const foldersIn = (path: string): string[] =>
  there(path)
    ? readdirSync(join(ROOT, path), { withFileTypes: true }).flatMap((d) =>
        d.isDirectory() ? [`${path}/${d.name}`] : [],
      )
    : [];

/** out is all that it said, data only what it was asked for: no warnings. */
export type Ran = { ok: boolean; out: string; data: string };
/** Runs a program of this repo's node_modules, or one of the machine. */
export const run = (program: string, args: string[], env: Record<string, string> = {}): Ran => {
  const own = join(TOOLS, 'node_modules/.bin', program);
  const done = spawnSync(existsSync(own) ? own : program, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 1e9,
    env: { ...process.env, NO_COLOR: '1', CLIPPY_CONF_DIR: join(ROOT, 'build/rules'), ...env },
  });
  return {
    ok: done.status === 0,
    data: done.stdout ?? '',
    out: `${done.stdout ?? ''}${done.stderr ?? ''}${done.error ? String(done.error) : ''}`.trim(),
  };
};

/** A check is a function that gives its faults. An empty list is a pass. */
export type Check = () => string[] | Promise<string[]>;

/** Makes a file with a check in it a command of its own. It says what's wrong, a line each, and ends with 1. */
export const command = async (url: string, check: Check, good: string): Promise<void> => {
  if (url !== pathToFileURL(process.argv[1] ?? '').href) return;
  const faults = await check();
  process.stdout.write(faults.length ? `NO\n- ${faults.join('\n- ')}\n` : `${good}\n`);
  process.exitCode = faults.length ? 1 : 0;
};
