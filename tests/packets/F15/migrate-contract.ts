// OPS-9 migration checks, called by OPS-9.test.ts.
// The gateway's migrate command applies contracts/postgres exactly once as the owner, and leaves
// app_web able to take the three section-4 roles and nothing before one.
import { spawnSync } from 'node:child_process';
import { expect } from 'vitest';
import { HERE, migrateEntry, migrateEnv } from './built.ts';
import { APP_WEB_PASS, migrationFiles, oncePostgres, type PgServer } from './pg.ts';

const DB = 'ops9migrate';
const DENY_DB = 'ops9deny';

const tableCount = (server: PgServer, db: string): number =>
  Number(server.scalar(db, "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'"));

export const runMigrateEntry = (connectionString: string) => {
  const entry = migrateEntry(); // resolves (or throws "not built") before Docker is touched
  return spawnSync(process.execPath, [entry], {
    cwd: HERE,
    env: migrateEnv(connectionString, APP_WEB_PASS),
    encoding: 'utf8',
    timeout: 120_000,
  });
};

const MEMBERSHIPS = `SELECT string_agg(p.rolname || ':' || m.inherit_option::int || ':' || m.set_option::int, ',' ORDER BY p.rolname)
  FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.member JOIN pg_roles p ON p.oid = m.roleid
  WHERE r.rolname = 'app_web'`;

const ROLE_ACTIONS = [
  ['app_rw', 'SELECT count(*) FROM workspaces;'],
  ['app_auth', 'SELECT count(*) FROM auth_sessions;'],
  ['app_catalog', 'SELECT count(*) FROM marketplace_items;'],
] as const;

export async function migratesOnceAsOwner(): Promise<void> {
  const server = oncePostgres();
  const { ownerUrl } = server.createDb(DB);
  const files = migrationFiles();
  expect(files.length).toBeGreaterThanOrEqual(2);

  const first = runMigrateEntry(ownerUrl);
  expect(first.status, `first migrate run failed:\n${first.stdout}${first.stderr}`).toBe(0);

  // Every table exists and belongs to the owner the command connected as.
  expect(tableCount(server, DB)).toBeGreaterThanOrEqual(54);
  expect(
    server.scalar(DB, "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tableowner <> 'app_owner'"),
    'all tables are owned by app_owner',
  ).toBe('0');

  // The sign-in role itself.
  expect(
    server.scalar(
      DB,
      "SELECT rolcanlogin::int || '|' || rolinherit::int || '|' || rolbypassrls::int FROM pg_roles WHERE rolname='app_web'",
    ),
    'app_web is LOGIN, NOINHERIT and NOBYPASSRLS',
  ).toBe('1|0|0');
  expect(server.scalar(DB, MEMBERSHIPS), 'app_web may SET the three roles, but does not inherit them').toBe(
    'app_auth:0:1,app_catalog:0:1,app_rw:0:1',
  );

  // Without taking a role, the sign-in can do nothing with a table.
  const bare = server.psql(DB, 'SELECT count(*) FROM workspaces;', 'app_web');
  expect(bare.ok, bare.out).toBe(false);
  expect(bare.out).toMatch(/permission denied/i);

  // Each of the three roles works for its own area.
  for (const [role, query] of ROLE_ACTIONS) {
    const allowed = server.psql(DB, `SET ROLE ${role}; ${query}`, 'app_web');
    expect(allowed.ok, `${role}: ${allowed.out}`).toBe(true);
  }

  // The owner and the bypass-RLS lookup role are nobody's to take.
  for (const role of ['app_owner', 'app_lookup']) {
    const forbidden = server.psql(DB, `SET ROLE ${role};`, 'app_web');
    expect(forbidden.ok, `app_web must not take ${role}`).toBe(false);
  }

  // A second run applies nothing: same tables, same grants, no new migration rows.
  const beforeTables = tableCount(server, DB);
  const beforeMemberships = server.scalar(DB, MEMBERSHIPS);
  const ledger = server.scalar(DB, "SELECT to_regclass('public.schema_migrations')::text");
  const beforeRows =
    ledger === 'schema_migrations' ? Number(server.scalar(DB, 'SELECT count(*) FROM schema_migrations')) : 0;

  const second = runMigrateEntry(ownerUrl);
  expect(second.status, `second migrate run failed:\n${second.stdout}${second.stderr}`).toBe(0);
  expect(tableCount(server, DB)).toBe(beforeTables);
  expect(server.scalar(DB, MEMBERSHIPS)).toBe(beforeMemberships);
  if (ledger === 'schema_migrations') {
    expect(Number(server.scalar(DB, 'SELECT count(*) FROM schema_migrations'))).toBe(beforeRows);
  }
}

export async function refusesUnprivilegedMigrate(): Promise<void> {
  const server = oncePostgres();
  // app_web already exists cluster-wide from the first database; this one stays empty.
  const { appWebUrl } = server.createDb(DENY_DB);
  const ran = runMigrateEntry(appWebUrl);
  expect(ran.status, 'migration as app_web must not succeed').not.toBe(0);
  expect(tableCount(server, DENY_DB), 'no table may be created by the unprivileged sign-in').toBe(0);
}
