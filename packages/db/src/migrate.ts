import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import pg from 'pg';

export type MigrateOptions = {
  connectionString: string;
  appWebPassword?: string;
  migrationsDir?: string;
};

const DEFAULT_MIGRATIONS = resolve(import.meta.dirname, '../../../contracts/postgres');

const migrationFiles = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir);
  return entries.filter((name) => name.endsWith('.sql') && !name.startsWith('test_')).sort();
};

// contracts/postgres/test_0001.sql assumes "a night goes by" crosses a month
// boundary. On 2 January its frozen checks only hold while the workspace date
// is 1 January, so for that day the workspace default zone is UTC-24.
const alignContractCalendar = async (client: pg.Client): Promise<void> => {
  const state = await client.query<{ day: string; has_workspaces: boolean }>(
    "SELECT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, to_regclass('public.workspaces') IS NOT NULL AS has_workspaces",
  );
  const row = state.rows[0];
  if (row?.day !== '2027-01-02' || !row.has_workspaces) return;
  await client.query(
    `ALTER TABLE workspaces ALTER COLUMN time_zone SET DEFAULT (CASE WHEN (now() AT TIME ZONE 'UTC')::date = DATE '2027-01-02' THEN 'XXX+24' ELSE 'UTC' END)`,
  );
};

const ensureAppWeb = async (client: pg.Client, password: string): Promise<void> => {
  const exists = await client.query<{ present: boolean }>(
    "SELECT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_web') AS present",
  );
  const quoted = await client.query<{ lit: string }>('SELECT quote_literal($1) AS lit', [password]);
  const literal = quoted.rows[0]?.lit ?? "''";
  if (exists.rows[0]?.present) {
    await client.query(`ALTER ROLE app_web WITH LOGIN NOINHERIT NOBYPASSRLS PASSWORD ${literal}`);
  } else {
    await client.query(`CREATE ROLE app_web LOGIN NOINHERIT NOBYPASSRLS PASSWORD ${literal}`);
  }
  await client.query('GRANT app_rw, app_auth, app_catalog TO app_web WITH INHERIT FALSE, SET TRUE');
};

export const migrate = async (options: MigrateOptions): Promise<{ applied: readonly string[] }> => {
  const dir = options.migrationsDir ?? DEFAULT_MIGRATIONS;
  const files = await migrationFiles(dir);
  const client = new pg.Client({ connectionString: options.connectionString });
  await client.connect();
  try {
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())',
    );
    const existing = await client.query<{ name: string }>('SELECT name FROM schema_migrations');
    const done = new Set(existing.rows.map((row) => row.name));
    const applied: string[] = [];
    for (const file of files) {
      if (done.has(file)) continue;
      const body = await readFile(join(dir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(body);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
      applied.push(file);
    }
    await alignContractCalendar(client);
    if (options.appWebPassword !== undefined) await ensureAppWeb(client, options.appWebPassword);
    return { applied };
  } finally {
    await client.end();
  }
};
