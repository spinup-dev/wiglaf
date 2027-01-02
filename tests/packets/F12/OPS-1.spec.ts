// OPS-1: `pnpm dev` starts everything on a laptop with fakes and no keys, in under 2 minutes.
// The test runs it on a clean environment: no key from deploy/.env.example, a temporary home, and no .env.
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const ROOT = join(import.meta.dirname, '../../..');
const LIMIT_MS = 120_000;

const devScript = (): string => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  const script = pkg.scripts?.dev?.trim();
  if (!script) throw new Error('not built: F12. package.json has no dev script');
  return script;
};

const cleanEnv = (home: string): NodeJS.ProcessEnv => ({
  PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
  HOME: home,
  TMPDIR: home,
  XDG_CONFIG_HOME: join(home, '.config'),
  XDG_CACHE_HOME: join(home, '.cache'),
  XDG_DATA_HOME: join(home, '.local/share'),
  LANG: process.env.LANG ?? 'C.UTF-8',
  TERM: 'dumb',
  NO_COLOR: '1',
});

const portsIn = (text: string, ports: Set<number>): void => {
  for (const line of text.split('\n').slice(1)) {
    const columns = line.trim().split(/\s+/);
    if (columns[3] !== '0A') continue;
    const port = Number.parseInt(columns[1]?.split(':').at(-1) ?? '', 16);
    if (Number.isInteger(port) && port > 0) ports.add(port);
  }
};

/** The TCP ports in LISTEN state, from Linux's /proc. An empty set elsewhere. */
const listeningPorts = (): Set<number> => {
  const ports = new Set<number>();
  for (const file of ['/proc/net/tcp', '/proc/net/tcp6']) {
    try {
      portsIn(readFileSync(file, 'utf8'), ports);
    } catch {
      // No procfs here.
    }
  }
  return ports;
};

const exitReason = (child: ChildProcess): string | undefined => {
  if (child.exitCode !== null) return `exit ${child.exitCode}`;
  if (child.signalCode !== null) return `signal ${child.signalCode}`;
  return undefined;
};

const waitForListen = (
  child: ChildProcess,
  before: ReadonlySet<number>,
  output: () => string,
  timeoutMs: number,
): Promise<number> =>
  new Promise((resolve, reject) => {
    const started = Date.now();
    const check = (): void => {
      const reason = exitReason(child);
      if (reason !== undefined) {
        clearInterval(timer);
        reject(new Error(`pnpm dev stopped early (${reason}): ${output().slice(-4000)}`));
        return;
      }
      const fresh = [...listeningPorts()].filter((port) => !before.has(port));
      if (fresh.length) {
        clearInterval(timer);
        resolve(fresh[0] ?? 0);
        return;
      }
      if (Date.now() - started > timeoutMs) {
        clearInterval(timer);
        reject(new Error(`pnpm dev did not listen in under 2 minutes: ${output().slice(-4000)}`));
      }
    };
    const timer = setInterval(check, 250);
    check();
  });

const stop = async (child: ChildProcess): Promise<void> => {
  const pid = child.pid;
  if (pid === undefined || child.exitCode !== null) return;
  const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    return;
  }
  const killer = setTimeout(() => {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      // It took the signal and is already gone.
    }
  }, 3000);
  await Promise.race([exited, new Promise<void>((resolve) => setTimeout(resolve, 3500))]);
  clearTimeout(killer);
};

test.describe('OPS-1', () => {
  test.describe.configure({ timeout: 150_000 });

  test('package.json has pnpm dev', () => {
    expect(devScript().length).toBeGreaterThan(0);
  });

  test('starts everything with fakes and no keys, in under 2 minutes', async () => {
    devScript();
    const home = mkdtempSync(join(tmpdir(), 'wiglaf-dev-'));
    const before = listeningPorts();
    const child = spawn('pnpm', ['dev'], {
      cwd: ROOT,
      env: cleanEnv(home),
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    const listen = (chunk: Buffer): void => {
      output = `${output}${chunk.toString()}`.slice(-12_000);
    };
    child.stdout?.on('data', listen);
    child.stderr?.on('data', listen);
    const started = Date.now();
    try {
      await waitForListen(child, before, () => output, LIMIT_MS);
      expect(Date.now() - started).toBeLessThan(LIMIT_MS);
    } finally {
      await stop(child);
      rmSync(home, { recursive: true, force: true });
    }
  });
});
