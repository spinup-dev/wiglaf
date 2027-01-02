// Ephemeral Postgres 18 container helper for F03 SQL tests. No external npm packages needed.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll } from 'vitest';
import { HERE } from './built.ts';

const OWNER_USER = 'app_owner';
const OWNER_PASS = 'f03_owner_pass';
export const APP_WEB_PASS = 'f03_app_web_pass';

export type PsqlResult = { ok: boolean; out: string; code: number };

export type PgServer = {
  containerId: string;
  port: number;
  urlFor: (dbName: string, user?: string, password?: string) => string;
  createDb: (name: string) => { name: string; ownerUrl: string; appWebUrl: string };
  psql: (dbName: string, sql: string, user?: string) => PsqlResult;
  psqlFile: (dbName: string, filePath: string, user?: string) => PsqlResult;
  stop: () => void;
};

const running: PgServer[] = [];
afterAll(() => {
  for (const server of running.splice(0)) server.stop();
});

const docker = (args: string[], input?: string): PsqlResult => {
  const done = spawnSync('docker', args, {
    encoding: 'utf8',
    maxBuffer: 1e8,
    ...(input !== undefined ? { input } : {}),
  });
  return {
    ok: done.status === 0,
    code: done.status ?? 1,
    out: `${done.stdout ?? ''}${done.stderr ?? ''}${done.error ? String(done.error) : ''}`,
  };
};

const pickImage = (): string => {
  if (process.env.POSTGRES_IMAGE) return process.env.POSTGRES_IMAGE;
  const stack = JSON.parse(readFileSync(join(HERE, 'build/stack.json'), 'utf8')) as {
    images?: { postgres?: string };
  };
  const wanted = `postgres:${stack.images?.postgres ?? '18.7-alpine'}`;
  if (docker(['image', 'inspect', wanted]).ok) return wanted;
  const local = docker(['images', '--format', '{{.Repository}}:{{.Tag}}', 'postgres']);
  const cached18 = local.out
    .split('\n')
    .map((line) => line.trim())
    .find((tag) => /^postgres:18\b/.test(tag));
  return cached18 ?? wanted;
};

const sleepSync = (ms: number): void => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

const waitReady = (containerId: string): void => {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (docker(['exec', containerId, 'pg_isready', '-h', '127.0.0.1', '-U', OWNER_USER, '-d', 'postgres']).ok) return;
    sleepSync(150);
  }
  throw new Error(`Postgres container ${containerId} did not become ready in 30 s`);
};

const hostPortOf = (containerId: string): number => {
  const raw = execFileSync('docker', ['port', containerId, '5432/tcp'], { encoding: 'utf8' }).trim();
  const match = /:(\d+)\s*$/.exec(raw.split('\n')[0] ?? '');
  if (!match?.[1]) throw new Error(`Could not read mapped port for ${containerId}: ${raw}`);
  return Number(match[1]);
};

export const startPostgres = (): PgServer => {
  const image = pickImage();
  const started = docker([
    'run',
    '-d',
    '--rm',
    '-p',
    '127.0.0.1::5432',
    '-e',
    `POSTGRES_USER=${OWNER_USER}`,
    '-e',
    `POSTGRES_PASSWORD=${OWNER_PASS}`,
    '-e',
    'POSTGRES_DB=postgres',
    image,
  ]);
  if (!started.ok) throw new Error(`Could not start ${image}: ${started.out}`);
  const containerId = started.out.trim();
  try {
    waitReady(containerId);
    const port = hostPortOf(containerId);
    const urlFor = (dbName: string, user = OWNER_USER, password = OWNER_PASS): string =>
      `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@127.0.0.1:${port}/${dbName}`;

    const psql = (dbName: string, sql: string, user = OWNER_USER): PsqlResult => {
      const pass = user === OWNER_USER ? OWNER_PASS : APP_WEB_PASS;
      return docker(
        [
          'exec',
          '-i',
          '-e',
          `PGPASSWORD=${pass}`,
          containerId,
          'psql',
          '-h',
          '127.0.0.1',
          '-U',
          user,
          '-d',
          dbName,
          '-v',
          'ON_ERROR_STOP=1',
          '-X',
        ],
        sql,
      );
    };

    const psqlFile = (dbName: string, filePath: string, user = OWNER_USER): PsqlResult =>
      psql(dbName, readFileSync(filePath, 'utf8'), user);

    const createDb = (name: string) => {
      const made = psql('postgres', `CREATE DATABASE "${name}";`);
      if (!made.ok) throw new Error(`Could not create database ${name}: ${made.out}`);
      return {
        name,
        ownerUrl: urlFor(name, OWNER_USER, OWNER_PASS),
        appWebUrl: urlFor(name, 'app_web', APP_WEB_PASS),
      };
    };

    let stopped = false;
    const stop = (): void => {
      if (stopped) return;
      stopped = true;
      docker(['rm', '-f', containerId]);
    };

    const server: PgServer = { containerId, port, urlFor, createDb, psql, psqlFile, stop };
    running.push(server);
    return server;
  } catch (error) {
    docker(['rm', '-f', containerId]);
    throw error;
  }
};

/** Starts one Postgres container lazily on first call, only after packages/db is proven present. */
export const oncePostgres = (): (() => PgServer) => {
  let server: PgServer | undefined;
  return () => {
    server ??= startPostgres();
    return server;
  };
};
