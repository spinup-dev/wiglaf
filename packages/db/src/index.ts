import type { UserId, WorkspaceId } from '@app/protocol';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { migrate } from './migrate.ts';
import * as schema1 from './schema/tables-1.ts';
import * as schema2 from './schema/tables-2.ts';
import * as schema3 from './schema/tables-3.ts';
import * as schema4 from './schema/tables-4.ts';
import * as schema5 from './schema/tables-5.ts';
import * as schema6 from './schema/tables-6.ts';
import * as schema7 from './schema/tables-7.ts';

export const schema = { ...schema1, ...schema2, ...schema3, ...schema4, ...schema5, ...schema6, ...schema7 };
export { migrate };

export type RawQuery = <Row = Record<string, unknown>>(
  statement: string,
  params?: readonly unknown[],
) => Promise<readonly Row[]>;

type Drizzle = ReturnType<typeof drizzle<typeof schema>>;
type DrizzleTx = Parameters<Parameters<Drizzle['transaction']>[0]>[0];
export type DbTx = DrizzleTx & { raw: RawQuery };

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

type SessionClient = { session: { client: pg.PoolClient } };

const attachRaw = (tx: DrizzleTx): DbTx => {
  const client = (tx as unknown as SessionClient).session.client;
  const raw: RawQuery = async <Row = Record<string, unknown>>(
    statement: string,
    params: readonly unknown[] = [],
  ): Promise<readonly Row[]> => {
    const result = await client.query(statement, [...params]);
    return result.rows as Row[];
  };
  return Object.assign(tx, { raw });
};

export const createDb = (options: CreateDbOptions): Db => {
  const pool = new pg.Pool({
    connectionString: options.connectionString,
    ...(options.max === undefined ? {} : { max: options.max }),
  });
  const db = drizzle(pool, { schema });
  const timeout = options.statementTimeoutMs;

  const open = async <T>(
    role: 'app_rw' | 'app_auth' | 'app_catalog',
    workspace: WorkspaceId | null | undefined,
    user: UserId | null | undefined,
    fn: (tx: DbTx) => Promise<T>,
  ): Promise<T> =>
    db.transaction(async (tx) => {
      await tx.execute(sql.raw(`SET LOCAL ROLE ${role}`));
      if (timeout !== undefined) {
        await tx.execute(sql.raw(`SET LOCAL statement_timeout = ${Math.max(0, Math.trunc(timeout))}`));
      }
      if (workspace !== undefined || user !== undefined) {
        await tx.execute(
          sql`SELECT set_config('app.workspace_id', ${workspace ?? ''}, true), set_config('app.user_id', ${user ?? ''}, true)`,
        );
      }
      return fn(attachRaw(tx));
    });

  return {
    withWorkspace: (ws, user, fn) => open('app_rw', ws, user, fn),
    withSignIn: (fn) => open('app_auth', undefined, undefined, fn),
    withCatalog: (fn) => open('app_catalog', undefined, undefined, fn),
    close: async () => {
      await pool.end();
    },
  };
};
