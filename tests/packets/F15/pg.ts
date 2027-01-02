// One ephemeral Postgres 18 container for OPS-9, with no npm dependency.
// Unlike F03's helper this container is not --rm: the need-removal matrix stops and starts it.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { afterAll } from 'vitest';
import { stackImages } from './built.ts';
import { freePort } from './probe.ts';

const OWNER_USER = 'app_owner';
const OWNER_PASS = 'f15_owner_pass';
export const APP_WEB_PASS = 'f15_app_web_pass';
/** Its own name for each run, because several copies of this repo test on one machine. */
const CONTAINER = `f15-ops9-${process.pid}-${randomBytes(4).toString('hex')}`;

export type PsqlResult = { ok: boolean; out: string; code: number };

export type PgServer = {
  createDb: (name: string) => { name: string; ownerUrl: string; appWebUrl: string };
  psql: (dbName: string, sql: string, user?: string) => PsqlResult;
  scalar: (dbName: string, sql: string, user?: string) => string;
  stop: () => void;
  start: () => void;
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

const passwordFor = (user: string): string => (user === OWNER_USER ? OWNER_PASS : APP_WEB_PASS);

const startContainer = (port: number): void => {
  const env = [`POSTGRES_USER=${OWNER_USER}`, `POSTGRES_PASSWORD=${OWNER_PASS}`, 'POSTGRES_DB=postgres'];
  // The port is chosen here. One that Docker chooses changes at each start, and the programs would look at the old one.
  const where = ['--name', CONTAINER, '-p', `127.0.0.1:${port}:5432`];
  const started = docker(['run', '-d', ...where, ...env.flatMap((pair) => ['-e', pair]), pickImage()]);
  if (!started.ok) {
    remove();
    throw new Error(`Could not start Postgres: ${started.out}`);
  }
};

/** With its volume, or each run would leave one behind. */
const remove = (): void => {
  docker(['rm', '-f', '-v', CONTAINER]);
};

const runPsql = (dbName: string, sql: string, user: string, more: string[] = []): PsqlResult =>
  docker(
    [
      ...['exec', '-i', '-e', `PGPASSWORD=${passwordFor(user)}`, CONTAINER],
      ...['psql', '-h', '127.0.0.1', '-U', user, '-d', dbName, '-v', 'ON_ERROR_STOP=1', '-X', ...more],
    ],
    sql,
  );

const startPostgres = async (): Promise<PgServer> => {
  const port = await freePort();
  startContainer(port);
  waitReady();

  const urlFor = (dbName: string, user: string): string =>
    `postgres://${user}:${passwordFor(user)}@127.0.0.1:${port}/${dbName}`;
  const act = (what: 'stop' | 'start'): void => {
    const ran = docker([what, CONTAINER]);
    if (!ran.ok) throw new Error(`Could not ${what} Postgres: ${ran.out}`);
  };

  return {
    psql: (dbName, sql, user = OWNER_USER) => runPsql(dbName, sql, user),
    scalar: (dbName, sql, user = OWNER_USER) => {
      const ran = runPsql(dbName, sql, user, ['-tA']);
      if (!ran.ok) throw new Error(`psql scalar failed: ${ran.out}`);
      return ran.out.trim();
    },
    createDb: (name) => {
      const made = runPsql('postgres', `CREATE DATABASE "${name}";`, OWNER_USER);
      if (!made.ok) throw new Error(`Create database ${name}: ${made.out}`);
      return { name, ownerUrl: urlFor(name, OWNER_USER), appWebUrl: urlFor(name, 'app_web') };
    },
    stop: () => act('stop'),
    start: () => {
      act('start');
      waitReady();
    },
  };
};

let server: Promise<PgServer> | undefined;
/** One container for the whole file, started lazily so a red "not built" test never reaches Docker. */
export const oncePostgres = (): Promise<PgServer> => {
  server ??= startPostgres();
  return server;
};

afterAll(async () => {
  await server?.then(remove, remove);
  server = undefined;
});
