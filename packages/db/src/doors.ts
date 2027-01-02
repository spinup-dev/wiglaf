import type { UserId, WorkspaceId } from '@app/protocol';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { Borrowed, heardElsewhere } from './connection.ts';
import { withoutDrizzleValues } from './faults.ts';
import * as schema from './schema/index.ts';
import type { Turns } from './turns.ts';

/** Runs one statement with its values on this transaction's own connection, and gives the rows. */
export type RawQuery = <Row = Record<string, unknown>>(
  statement: string,
  params?: readonly unknown[],
) => Promise<readonly Row[]>;

type Drizzle = ReturnType<typeof drizzle<typeof schema>>;
type DrizzleTx = Parameters<Parameters<Drizzle['transaction']>[0]>[0];
export type DbTx = DrizzleTx & { readonly raw: RawQuery };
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
  /** How long a door waits for a connection, free or new. 10 seconds when left out. */
  readonly connectTimeoutMs?: number;
};

type Caller = {
  readonly role: 'app_rw' | 'app_auth' | 'app_catalog';
  readonly ws: WorkspaceId | null;
  readonly user: UserId | null;
};

// Every door sets all of them, each for this transaction only. So nothing that an earlier one left on the connection counts.
const ENTER = `SELECT set_config('role', $1, true), set_config('app.workspace_id', $2, true), set_config('app.user_id', $3, true),
  set_config('statement_timeout', COALESCE($4, current_setting('statement_timeout')), true)`;

const rawOn =
  (client: pg.PoolClient): RawQuery =>
  async <Row>(statement: string, params: readonly unknown[] = []) =>
    (await client.query(statement, [...params])).rows as Row[];

/** Every query of Drizzle, built, prepared or relational, is made by its session. So here none is missed. */
const drizzleOn = (client: pg.PoolClient) => {
  const drizzled = drizzle(client, { schema });
  const { session } = drizzled._;
  const prepare = session.prepareQuery.bind(session);
  session.prepareQuery = (...args) => {
    const prepared = prepare(...args);
    const execute = prepared.execute.bind(prepared);
    prepared.execute = async (values) => {
      try {
        return await execute(values);
      } catch (thrown) {
        throw withoutDrizzleValues(thrown);
      }
    };
    return prepared;
  };
  return drizzled;
};

/** Inner transactions of one connection come one after the other, at every depth. */
const inTurns = <Tx extends DrizzleTx>(tx: Tx, turns: Turns): Tx => {
  const open = tx.transaction.bind(tx);
  tx.transaction = (work) => turns.inner(() => open((inner) => work(inTurns(inner, turns))));
  return tx;
};

const NONE_FREE = 'timeout exceeded when trying to connect';

const take = async (pool: pg.Pool): Promise<Borrowed> => {
  try {
    return new Borrowed(await pool.connect());
  } catch (cause) {
    if (!(cause instanceof Error) || cause.message !== NONE_FREE) throw cause;
    const why = `None of the ${pool.totalCount} connections came free in time.`;
    const advice = 'A door opened inside another one takes a second connection: open it after the first has ended.';
    throw new Error(`${why} ${advice}`, { cause });
  }
};

const inTransaction = async <T>(pool: pg.Pool, caller: Caller, timeout: string | null, fn: Work<T>): Promise<T> => {
  const borrowed = await take(pool);
  const { client, turns } = borrowed;
  try {
    const result = await drizzleOn(client).transaction(async (tx) => {
      await client.query(ENTER, [caller.role, caller.ws ?? '', caller.user ?? '', timeout]);
      return turns.whole(() => fn(Object.assign(inTurns(tx, turns), { raw: rawOn(client) })));
    });
    borrowed.assertSaved();
    return result;
  } finally {
    await borrowed.giveBack();
  }
};

export const createDb = (options: CreateDbOptions): Db => {
  const { connectionString, max, statementTimeoutMs, connectTimeoutMs = 10_000 } = options;
  const size = max === undefined ? {} : { max };
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: connectTimeoutMs, ...size });
  pool.on('error', heardElsewhere);
  const timeout = statementTimeoutMs === undefined ? null : String(Math.trunc(statementTimeoutMs));
  return {
    withWorkspace: (ws, user, fn) => inTransaction(pool, { role: 'app_rw', ws, user }, timeout, fn),
    withSignIn: (fn) => inTransaction(pool, { role: 'app_auth', ws: null, user: null }, timeout, fn),
    withCatalog: (fn) => inTransaction(pool, { role: 'app_catalog', ws: null, user: null }, timeout, fn),
    close: () => pool.end(),
  };
};
