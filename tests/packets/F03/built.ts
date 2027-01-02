// What F03 builds in packages/db, as its tests call it. Everything else inside packages/db is the builder's own.
//
// packages/db/index.ts (or src/index.ts, per package.json "exports"):
//   createDb(options: { connectionString: string; max?: number; statementTimeoutMs?: number }): Db
//     Holds one pg Pool internally (never exported) and exposes only the three doors plus close():
//       withWorkspace<T>(ws: WorkspaceId | null, user: UserId | null, fn: (tx: DbTx) => Promise<T>): Promise<T>
//         Opens a transaction, runs SET LOCAL ROLE app_rw, sets app.workspace_id and app.user_id via set_config(..., true)
//         (or empty string when null), runs fn(tx), and commits or rolls back.
//       withSignIn<T>(fn: (tx: DbTx) => Promise<T>): Promise<T>
//         Opens a transaction, runs SET LOCAL ROLE app_auth, runs fn(tx), and commits or rolls back.
//       withCatalog<T>(fn: (tx: DbTx) => Promise<T>): Promise<T>
//         Opens a transaction, runs SET LOCAL ROLE app_catalog, runs fn(tx), and commits or rolls back.
//       close(): Promise<void>
//     Inside fn(tx), tx is the Drizzle transaction for that connection AND has
//       tx.raw<Row>(sql: string, params?: readonly unknown[]): Promise<readonly Row[]>
//     which runs a parameterized query on that same transaction client and returns its rows.
//     Raw pool (pool, getPool, createPool) must NOT be exported from packages/db.
//
//   migrate(options: { connectionString: string; appWebPassword?: string; migrationsDir?: string }): Promise<{ applied: readonly string[] }>
//     Applies every SQL file in migrationsDir (defaults to contracts/postgres/, excluding test_*.sql) in filename order,
//     tracking applied files so re-running applies nothing. When appWebPassword is set, ensures role app_web exists
//     (LOGIN NOINHERIT NOBYPASSRLS) with that password and:
//       GRANT app_rw, app_auth, app_catalog TO app_web WITH INHERIT FALSE, SET TRUE
//
//   schema: Record<string, unknown>
//     Drizzle pgTable definitions matching contracts/postgres/*.sql.
//
// packages/db/drizzle.config.ts:
//   Standard drizzle-kit config (dialect: 'postgresql') whose `schema` points to the Drizzle schema file(s).
//
// packages/db/rules/index.ts (exported as "@app/db/rules"):
//   dbFaults(files: Record<string, string>): string[]       DAT-1
//   privacyFaults(files: Record<string, string>): string[]  DAT-12
//   Both take repo-relative path -> file text and return one line per fault: "path:line what's wrong".
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { UserId, WorkspaceId } from '../../../contracts/protocol/ids.ts';

export const HERE = join(import.meta.dirname, '../../..');
export const DB_PKG = 'packages/db';

export type Files = Record<string, string>;

export type DbTx = {
  raw: <Row = Record<string, unknown>>(sql: string, params?: readonly unknown[]) => Promise<readonly Row[]>;
};

export type Db = {
  withWorkspace: <T>(ws: WorkspaceId | null, user: UserId | null, fn: (tx: DbTx) => Promise<T>) => Promise<T>;
  withSignIn: <T>(fn: (tx: DbTx) => Promise<T>) => Promise<T>;
  withCatalog: <T>(fn: (tx: DbTx) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
};

export type CreateDbOptions = {
  connectionString: string;
  max?: number;
  statementTimeoutMs?: number;
};

export type MigrateOptions = {
  connectionString: string;
  appWebPassword?: string;
  migrationsDir?: string;
};

export type DbModule = {
  createDb: (options: CreateDbOptions) => Db;
  migrate: (options: MigrateOptions) => Promise<{ applied: readonly string[] }>;
  schema: Record<string, unknown>;
  [key: string]: unknown;
};

export type DbRules = {
  dbFaults: (files: Files) => string[];
  privacyFaults: (files: Files) => string[];
};

export const notBuilt = (what: string): Error => new Error(`not built: F03. ${what}`);

const manifestDoor = (folder: string): string[] => {
  const path = join(HERE, folder, 'package.json');
  if (!existsSync(path)) return [];
  const { exports } = JSON.parse(readFileSync(path, 'utf8')) as { exports?: string | Record<string, unknown> };
  const door = typeof exports === 'object' ? exports['.'] : exports;
  return typeof door === 'string' ? [join(folder, door)] : [];
};

export const dbDoorPath = (): string => {
  const ways = [...manifestDoor(DB_PKG), `${DB_PKG}/index.ts`, `${DB_PKG}/src/index.ts`];
  const found = ways.find((path) => existsSync(join(HERE, path)));
  if (!found) throw notBuilt(`There is no ${DB_PKG}/index.ts`);
  return join(HERE, found);
};

export const openDbPackage = async (): Promise<DbModule> => {
  const door = dbDoorPath();
  const mod = (await import(/* @vite-ignore */ pathToFileURL(door).href)) as Partial<DbModule>;
  for (const name of ['createDb', 'migrate'] as const) {
    if (typeof mod[name] !== 'function') throw notBuilt(`${DB_PKG} gives no ${name}`);
  }
  if (!mod.schema || typeof mod.schema !== 'object') throw notBuilt(`${DB_PKG} gives no schema`);
  return mod as DbModule;
};

export const openDbRules = async (): Promise<DbRules> => {
  const ways = [`${DB_PKG}/rules/index.ts`, `${DB_PKG}/src/rules/index.ts`];
  const found = ways.find((path) => existsSync(join(HERE, path)));
  if (!found) throw notBuilt(`There is no ${DB_PKG}/rules/index.ts`);
  const mod = (await import(/* @vite-ignore */ pathToFileURL(join(HERE, found)).href)) as Partial<DbRules>;
  for (const name of ['dbFaults', 'privacyFaults'] as const) {
    if (typeof mod[name] !== 'function') throw notBuilt(`${found} gives no ${name}`);
  }
  return mod as DbRules;
};

/** Resolves the Drizzle schema entry point configured in packages/db/drizzle.config.ts. */
export const dbSchemaConfig = async (): Promise<{ configPath: string; schema: string | string[] }> => {
  const configPath = join(HERE, DB_PKG, 'drizzle.config.ts');
  if (!existsSync(configPath)) throw notBuilt(`There is no ${DB_PKG}/drizzle.config.ts`);
  const loaded = (await import(/* @vite-ignore */ pathToFileURL(configPath).href)) as {
    default?: { schema?: string | string[] };
    schema?: string | string[];
  };
  const cfg = loaded.default ?? loaded;
  if (!cfg.schema) throw notBuilt(`${DB_PKG}/drizzle.config.ts sets no schema`);
  const pkgRoot = join(HERE, DB_PKG);
  const schema = Array.isArray(cfg.schema) ? cfg.schema.map((p) => resolve(pkgRoot, p)) : resolve(pkgRoot, cfg.schema);
  return { configPath, schema };
};

export const drizzleKitBin = (): string => {
  const candidates = [join(HERE, DB_PKG, 'node_modules/.bin/drizzle-kit'), join(HERE, 'node_modules/.bin/drizzle-kit')];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw notBuilt('drizzle-kit is not installed in packages/db');
  return found;
};
