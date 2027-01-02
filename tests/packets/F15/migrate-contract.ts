// OPS-9 migration checks, called by OPS-9.test.ts.
// The gateway's migrate command applies contracts/postgres exactly once as the owner, and leaves
// app_web able to take the three section-4 roles and nothing before one.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect } from 'vitest';
import { HERE, migrateEntry, migrateEnv, SQL_DIR } from './built.ts';
import { APP_WEB_PASS, oncePostgres, type PgServer } from './pg.ts';

const DB = 'ops9migrate';
const DENY_DB = 'ops9deny';

const tableCount = (server: PgServer, db: string): number =>
  Number(server.scalar(db, "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'"));

export const runMigrateEntry = (connectionString: string, migrationsDir?: string) =>
  spawnSync(process.execPath, [migrateEntry()], {
    cwd: HERE,
    env: migrateEnv(connectionString, APP_WEB_PASS, migrationsDir),
    encoding: 'utf8',
    timeout: 120_000,
  });

/** The migrate command must succeed. Its own words are the best clue when it doesn't. */
export const migrated = (connectionString: string, migrationsDir?: string): void => {
  const ran = runMigrateEntry(connectionString, migrationsDir);
  expect(ran.status, `the migrate command failed:\n${ran.stdout}${ran.stderr}`).toBe(0);
};

const MEMBERSHIPS = `SELECT string_agg(p.rolname || ':' || m.inherit_option::int || ':' || m.set_option::int, ',' ORDER BY p.rolname)
  FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.member JOIN pg_roles p ON p.oid = m.roleid
  WHERE r.rolname = 'app_web'`;

const ATTRIBUTES = `SELECT concat_ws('|', rolcanlogin::int, rolinherit::int, rolbypassrls::int, rolsuper::int, rolcreaterole::int, rolcreatedb::int)
  FROM pg_roles WHERE rolname = 'app_web'`;

/** Tables, sequences and the functions that look past the row rule: everything app_web could reach by itself. */
const BARE_RIGHTS = `SELECT concat_ws(', ',
    (SELECT string_agg(c.relname, ', ') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm')
      AND (has_table_privilege('app_web', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') OR has_any_column_privilege('app_web', c.oid, 'SELECT, INSERT, UPDATE'))),
    (SELECT string_agg(s.relname, ', ') FROM pg_class s WHERE s.relnamespace = 'public'::regnamespace
      AND CASE WHEN s.relkind = 'S' THEN has_sequence_privilege('app_web', s.oid, 'USAGE, SELECT, UPDATE') ELSE false END),
    (SELECT string_agg(p.proname, ', ') FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef
      AND has_function_privilege('app_web', p.oid, 'EXECUTE')))`;

const ROLE_ACTIONS = [
  ['app_rw', 'SELECT count(*) FROM workspaces;'],
  ['app_auth', 'SELECT count(*) FROM auth_sessions;'],
  ['app_catalog', 'SELECT count(*) FROM marketplace_items;'],
] as const;

export async function migratesAsOwner(): Promise<void> {
  migrateEntry(); // "not built" before Docker is touched
  const server = await oncePostgres();
  const { ownerUrl } = server.createDb(DB);
  migrated(ownerUrl);

  expect(tableCount(server, DB), 'every table of contracts/postgres').toBeGreaterThanOrEqual(54);
  const strangers = "SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tableowner <> 'app_owner'";
  expect(server.scalar(DB, strangers), 'all tables are owned by app_owner').toBe('0');

  expect(server.scalar(DB, ATTRIBUTES), 'app_web is LOGIN, NOINHERIT, NOBYPASSRLS and nothing more').toBe(
    '1|0|0|0|0|0',
  );
  expect(server.scalar(DB, MEMBERSHIPS), 'app_web may SET the three roles, but does not inherit them').toBe(
    'app_auth:0:1,app_catalog:0:1,app_rw:0:1',
  );
  appWebNeedsARole(server);
}

const appWebNeedsARole = (server: PgServer): void => {
  const bare = server.psql(DB, 'SELECT count(*) FROM workspaces;', 'app_web');
  expect(bare.ok, bare.out).toBe(false);
  expect(bare.out).toMatch(/permission denied/i);
  const makes = server.psql(DB, 'CREATE TABLE mine (id int);', 'app_web');
  expect(makes.ok, 'app_web makes no table').toBe(false);
  expect(server.scalar(DB, BARE_RIGHTS), 'what app_web can reach without a role').toBe('');

  for (const [role, query] of ROLE_ACTIONS) {
    const allowed = server.psql(DB, `SET ROLE ${role}; ${query}`, 'app_web');
    expect(allowed.ok, `${role}: ${allowed.out}`).toBe(true);
  }
  for (const role of ['app_owner', 'app_lookup']) {
    const forbidden = server.psql(DB, `SET ROLE ${role};`, 'app_web');
    expect(forbidden.out, `app_web must not take ${role}`).toMatch(/permission denied to set role/i);
  }
};

/** One more migration that leaves a mark each time it runs, on top of a database that is already in use. */
export async function runsEachMigrationOnce(): Promise<void> {
  migrateEntry();
  const server = await oncePostgres();
  const { ownerUrl } = server.createDb('ops9once');
  migrated(ownerUrl);

  const dir = mkdtempSync(join(tmpdir(), 'f15-sql-'));
  try {
    cpSync(SQL_DIR, dir, { recursive: true });
    const mark = 'CREATE TABLE IF NOT EXISTS f15_marks (n int);\nINSERT INTO f15_marks VALUES (1);\n';
    writeFileSync(join(dir, '9999_f15_mark.sql'), mark);
    writeFileSync(join(dir, 'test_9999.sql'), mark);
    for (const time of ['the first time', 'again', 'and once more']) {
      migrated(ownerUrl, dir);
      expect(server.scalar('ops9once', 'SELECT count(*) FROM f15_marks'), `marks after ${time}`).toBe('1');
    }
    expect(server.scalar('ops9once', MEMBERSHIPS)).toBe('app_auth:0:1,app_catalog:0:1,app_rw:0:1');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function refusesUnprivilegedMigrate(): Promise<void> {
  migrateEntry();
  const server = await oncePostgres();
  // The sign-in belongs to the whole server, so a run as the owner elsewhere makes it. This database stays empty.
  migrated(server.createDb('ops9denyfirst').ownerUrl);
  const { appWebUrl } = server.createDb(DENY_DB);
  expect(server.scalar(DENY_DB, 'SELECT 1', 'app_web'), 'app_web can sign in').toBe('1');

  const ran = runMigrateEntry(appWebUrl);
  expect(ran.status, 'migration as app_web must not succeed').not.toBe(0);
  expect(ran.status, 'and it says so by itself, without hanging').not.toBeNull();
  expect(tableCount(server, DENY_DB), 'no table may be created by the unprivileged sign-in').toBe(0);
}
