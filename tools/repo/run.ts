import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The top folder of the repo. A test points ROOT at a small made-up repo of its own. */
export const ROOT = process.env.REPO_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '../..');
const TOOLS = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** The text of a file, with the line ends of Windows taken for our own. */
export const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n');
export const readJson = <T>(path: string): T => JSON.parse(read(path)) as T;
export const there = (path: string): boolean => existsSync(join(ROOT, path));

/** What a command of git lists. Only with -z does it write a name as it is, also one in Hindi or with a newline in it. */
export const listed = (command: string, ...args: string[]): string[] =>
  execFileSync('git', [command, '-z', ...args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e9 })
    .split('\0')
    .filter(Boolean);
/** Every file git knows or would take in, so nothing in node_modules or dist. A dot in the pattern stands for a newline too. */
export const files = (pattern: RegExp): string[] => {
  const whole = new RegExp(pattern.source, [...new Set(`${pattern.flags}s`)].join(''));
  return listed('ls-files', '-co', '--exclude-standard').filter((path) => whole.test(path) && there(path));
};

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

/** A program that a check needs isn't on this machine. In CI the check calls that a fault. Elsewhere it stops nobody, but it's said. */
export const passedOver = (what: string, program: string): string[] =>
  process.env.CI ? [] : [`Not looked at: ${what}. ${program} is not on this machine. CI has it, and looks`];

/** Was this file started, or only imported? The way to it may go through a link. */
export const isStarted = (url: string): boolean =>
  process.argv[1] !== undefined &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

/** Makes a file with a check in it a command of its own. It says what's wrong, a line each, and ends with 1. */
export const command = async (
  url: string,
  check: Check,
  good: string,
  notes: () => string[] = () => [],
): Promise<void> => {
  if (!isStarted(url)) return;
  const faults = await check();
  process.stdout.write(faults.length ? `NO\n- ${faults.join('\n- ')}\n` : `${notes().join('\n') || good}\n`);
  process.exitCode = faults.length ? 1 : 0;
};
