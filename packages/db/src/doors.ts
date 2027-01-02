import type { UserId, WorkspaceId } from '@app/protocol';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema/index.ts';

/** Runs one statement with its values on this transaction's own connection, and gives the rows. */
export type RawQuery = <Row = Record<string, unknown>>(
  statement: string,
  params?: readonly unknown[],
) => Promise<readonly Row[]>;

type Drizzle = ReturnType<typeof drizzle<typeof schema>>;
export type DbTx = Parameters<Parameters<Drizzle['transaction']>[0]>[0] & { readonly raw: RawQuery };
type Work<T> = (tx: DbTx) => Promise<T>;

export interface Db {
  /** All ordinary work. Without a workspace a person sees only what comes before one: their own list of them. */
  withWorkspace<T>(ws: WorkspaceId | null, user: UserId | null, fn: Work<T>): Promise<T>;
  /** Accounts and sessions. Only for the gateway's auth folder. */
  withSignIn<T>(fn: Work<T>): Promise<T>;
  /** The marketplace and the reports. Only for the scanner and the staff desk. */
  withCatalog<T>(fn: Work<T>): Promise<T>;
  close(): Promise<void>;
}

export type CreateDbOptions = {
  readonly connectionString: string;
  readonly max?: number;
  readonly statementTimeoutMs?: number;
};

type Caller = {
  readonly role: 'app_rw' | 'app_auth' | 'app_catalog';
  readonly ws: WorkspaceId | null;
  readonly user: UserId | null;
};

// Every door sets all of them, each for this transaction only. So nothing that an earlier one left on the connection counts.
const ENTER = `SELECT set_config('role', $1, true), set_config('app.workspace_id', $2, true), set_config('app.user_id', $3, true),
  set_config('statement_timeout', COALESCE($4, current_setting('statement_timeout')), true)`;

// A lost connection also rejects the query that runs on it, and the pool drops it. Unheard, the event would end the process.
const heardElsewhere = (): void => {};

type Guarded = {
  readonly client: pg.PoolClient;
  /** What Postgres did last: COMMIT when it saved, ROLLBACK when it only said yes to one. */
  readonly lastCommand: () => string;
  readonly shut: () => void;
};

/** The connection as this transaction sees it. Once shut it refuses, or a query sent late would run inside the next customer's transaction. */
const guard = (connection: pg.PoolClient): Guarded => {
  let open = true;
  let lastCommand = '';
  const query = async (...args: readonly unknown[]): Promise<pg.QueryResult> => {
    if (!open) throw new Error('This transaction is over. Await every query inside the function that opened it.');
    const result: pg.QueryResult = await Reflect.apply(connection.query, connection, args);
    lastCommand = result.command;
    return result;
  };
  return {
    client: new Proxy(connection, { get: (it, key) => (key === 'query' ? query : Reflect.get(it, key)) }),
    lastCommand: () => lastCommand,
    shut: () => {
      open = false;
    },
  };
};

const rawOn =
  (client: pg.PoolClient): RawQuery =>
  async <Row>(statement: string, params: readonly unknown[] = []) =>
    (await client.query(statement, [...params])).rows as Row[];

const inTransaction = async <T>(pool: pg.Pool, caller: Caller, timeout: string | null, fn: Work<T>): Promise<T> => {
  const connection = await pool.connect();
  connection.on('error', heardElsewhere);
  const { client, lastCommand, shut } = guard(connection);
  try {
    const result = await drizzle(client, { schema }).transaction(async (tx) => {
      await client.query(ENTER, [caller.role, caller.ws ?? '', caller.user ?? '', timeout]);
      return fn(Object.assign(tx, { raw: rawOn(client) }));
    });
    // After a statement that failed, Postgres answers COMMIT with a rollback and no error, and the caller would think it's saved.
    if (lastCommand() !== 'COMMIT') throw new Error('A statement in this transaction failed, so nothing was saved.');
    return result;
  } finally {
    shut();
    connection.off('error', heardElsewhere);
    connection.release(connection.getTransactionStatus() !== 'I');
  }
};

export const createDb = ({ connectionString, max, statementTimeoutMs }: CreateDbOptions): Db => {
  const pool = new pg.Pool({ connectionString, ...(max === undefined ? {} : { max }) });
  pool.on('error', heardElsewhere);
  const timeout = statementTimeoutMs === undefined ? null : String(Math.trunc(statementTimeoutMs));
  return {
    withWorkspace: (ws, user, fn) => inTransaction(pool, { role: 'app_rw', ws, user }, timeout, fn),
    withSignIn: (fn) => inTransaction(pool, { role: 'app_auth', ws: null, user: null }, timeout, fn),
    withCatalog: (fn) => inTransaction(pool, { role: 'app_catalog', ws: null, user: null }, timeout, fn),
    close: () => pool.end(),
  };
};
