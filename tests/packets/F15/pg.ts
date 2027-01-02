// One ephemeral Postgres 18 container for OPS-9, with no npm dependency.
// Unlike F03's helper this container is not --rm: the need-removal matrix stops and starts it.
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll } from 'vitest';
import { HERE, stackImages } from './built.ts';

const OWNER_USER = 'app_owner';
const OWNER_PASS = 'f15_owner_pass';
export const APP_WEB_PASS = 'f15_app_web_pass';
const CONTAINER = 'f15-ops9-pg';

export type PsqlResult = { ok: boolean; out: string; code: number };

export type PgServer = {
  port: number;
  createDb: (name: string) => { name: string; ownerUrl: string; appWebUrl: string };
  psql: (dbName: string, sql: string, user?: string) => PsqlResult;
  scalar: (dbName: string, sql: string, user?: string) => string;
  stop: () => void;
  start: () => void;
  remove: () => void;
};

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

const sleepSync = (ms: number): void => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

const pickImage = (): string => {
  if (process.env.POSTGRES_IMAGE) return process.env.POSTGRES_IMAGE;
  const wanted = `postgres:${stackImages().postgres}`;
  if (docker(['image', 'inspect', wanted]).ok) return wanted;
  const local = docker(['images', '--format', '{{.Repository}}:{{.Tag}}', 'postgres']);
  const cached18 = local.out
    .split('\n')
    .map((line) => line.trim())
    .find((tag) => /^postgres:18\b/.test(tag));
  return cached18 ?? wanted;
};

const waitReady = (): void => {
  const deadline = Date.now() + 40_000;
  while (Date.now() < deadline) {
    if (docker(['exec', CONTAINER, 'pg_isready', '-h', '127.0.0.1', '-U', OWNER_USER, '-d', 'postgres']).ok) return;
    sleepSync(200);
  }
  throw new Error(`Postgres container ${CONTAINER} did not become ready in 40 s`);
};

const hostPort = (): number => {
  const raw = execFileSync('docker', ['port', CONTAINER, '5432/tcp'], { encoding: 'utf8' }).trim();
  const match = /:(\d+)\s*$/.exec(raw.split('\n')[0] ?? '');
  if (!match?.[1]) throw new Error(`Could not read mapped Postgres port: ${raw}`);
  return Number(match[1]);
};

const passwordFor = (user: string): string => (user === OWNER_USER ? OWNER_PASS : APP_WEB_PASS);

export const startPostgres = (): PgServer => {
  docker(['rm', '-f', CONTAINER]);
  const started = docker([
    'run',
    '-d',
    '--name',
    CONTAINER,
    '-p',
    '127.0.0.1::5432',
    '-e',
    `POSTGRES_USER=${OWNER_USER}`,
    '-e',
    `POSTGRES_PASSWORD=${OWNER_PASS}`,
    '-e',
    'POSTGRES_DB=postgres',
    pickImage(),
  ]);
  if (!started.ok) throw new Error(`Could not start Postgres: ${started.out}`);

  let port = 0;
  try {
    waitReady();
    port = hostPort();
  } catch (error) {
    docker(['rm', '-f', CONTAINER]);
    throw error;
  }

  const urlFor = (dbName: string, user = OWNER_USER, password = passwordFor(user)): string =>
    `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@127.0.0.1:${port}/${dbName}`;

  const psql: PgServer['psql'] = (dbName, sql, user = OWNER_USER) =>
    docker(
      [
        'exec',
        '-i',
        '-e',
        `PGPASSWORD=${passwordFor(user)}`,
        CONTAINER,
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

  const scalar: PgServer['scalar'] = (dbName, sql, user = OWNER_USER) => {
    const ran = docker(
      [
        'exec',
        '-i',
        '-e',
        `PGPASSWORD=${passwordFor(user)}`,
        CONTAINER,
        'psql',
        '-h',
        '127.0.0.1',
        '-U',
        user,
        '-d',
        dbName,
        '-tA',
        '-F',
        '|',
        '-X',
      ],
      sql,
    );
    if (!ran.ok) throw new Error(`psql scalar failed: ${ran.out}`);
    return ran.out.trim();
  };

  const createDb: PgServer['createDb'] = (name) => {
    const made = psql('postgres', `CREATE DATABASE "${name}";`);
    if (!made.ok && !made.out.includes('already exists')) throw new Error(`Create database ${name}: ${made.out}`);
    return { name, ownerUrl: urlFor(name), appWebUrl: urlFor(name, 'app_web', APP_WEB_PASS) };
  };

  const stop = (): void => {
    const ran = docker(['stop', CONTAINER]);
    if (!ran.ok) throw new Error(`Could not stop Postgres: ${ran.out}`);
  };
  const start = (): void => {
    const ran = docker(['start', CONTAINER]);
    if (!ran.ok) throw new Error(`Could not start Postgres: ${ran.out}`);
    waitReady();
  };
  const remove = (): void => {
    docker(['rm', '-f', CONTAINER]);
  };

  return { port, createDb, psql, scalar, stop, start, remove };
};

let server: PgServer | undefined;
/** One container for the whole file, started lazily so a red "not built" test never reaches Docker. */
export const oncePostgres = (): PgServer => {
  server ??= startPostgres();
  return server;
};

afterAll(() => {
  server?.remove();
  server = undefined;
});

/** The SQL files the migration command must apply, in order (same filter as the F03 contract). */
export const migrationFiles = (): string[] =>
  readdirSync(join(HERE, 'contracts/postgres'))
    .filter((file) => file.endsWith('.sql') && !file.startsWith('test_'))
    .sort();

/** Reads a contract SQL file for the checks that load it directly. */
export const readSql = (name: string): string => readFileSync(join(HERE, 'contracts/postgres', name), 'utf8');
