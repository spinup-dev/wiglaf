import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { withoutValues } from './faults.ts';

export type MigrateOptions = {
  readonly connectionString: string;
  /** Set it where the programs sign in to this database. Then app_web is made, or brought back to what it has to be. */
  readonly appWebPassword?: string;
  readonly migrationsDir?: string;
};

const CONTRACTS = resolve(import.meta.dirname, '../../../contracts/postgres');

// The list has a schema of its own: 0001_init.sql opens every table in public to app_rw, and no customer's request may change it.
const LIST = `CREATE SCHEMA IF NOT EXISTS migrations;
CREATE TABLE IF NOT EXISTS migrations.applied (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`;

const filesIn = async (dir: string): Promise<readonly string[]> =>
  (await readdir(dir)).filter((name) => name.endsWith('.sql') && !name.startsWith('test_')).sort();

const waiting = async (client: pg.Client, dir: string): Promise<readonly string[]> => {
  const { rows } = await client.query<{ name: string }>('SELECT name FROM migrations.applied');
  const done = new Set(rows.map((row) => row.name));
  return (await filesIn(dir)).filter((name) => !done.has(name));
};

const apply = async (client: pg.Client, dir: string, name: string): Promise<void> => {
  const body = await readFile(join(dir, name), 'utf8');
  await client.query('BEGIN');
  try {
    await client.query(body);
    await client.query('INSERT INTO migrations.applied (name) VALUES ($1)', [name]);
    await client.query('COMMIT');
  } catch (thrown) {
    await client.query('ROLLBACK');
    throw new Error(`${name} could not be applied, and nothing of it was kept`, {
      cause: withoutValues(thrown, body),
    });
  }
};

// As the note above the roles in 0001_init.sql asks: no right of its own, and one role taken for one transaction.
const ensureAppWeb = async (client: pg.Client, password: string): Promise<void> => {
  const { rowCount } = await client.query("SELECT FROM pg_roles WHERE rolname = 'app_web'");
  if (!rowCount) await client.query('CREATE ROLE app_web');
  const secret = client.escapeLiteral(password);
  await client.query(
    `ALTER ROLE app_web LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD ${secret}`,
  );
  await client.query('GRANT app_rw, app_auth, app_catalog TO app_web WITH INHERIT FALSE, SET TRUE');
};

/** Applies what isn't applied yet, in the order of the names, each file whole or not at all. */
export const migrate = async (options: MigrateOptions): Promise<{ applied: readonly string[] }> => {
  const dir = options.migrationsDir ?? CONTRACTS;
  const client = new pg.Client({ connectionString: options.connectionString });
  await client.connect();
  try {
    // Two programs that start at once: the second waits here, then finds nothing left. The lock ends with the connection.
    await client.query("SELECT pg_advisory_lock(hashtextextended('migrations.applied', 0))");
    await client.query(LIST);
    const applied = await waiting(client, dir);
    for (const name of applied) await apply(client, dir, name);
    if (options.appWebPassword !== undefined) await ensureAppWeb(client, options.appWebPassword);
    return { applied };
  } finally {
    await client.end();
  }
};
