// What a door does beside its rows: what stays on its connection, what stands beside it, and what its errors say.
import { inspect } from 'node:util';
import type { UserId, WorkspaceId } from '@app/protocol';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APP_WEB_PASS, oncePostgres, type PgServer } from '../../../tests/packets/F03/pg.ts';
import { createDb, type Db, type DbTx, migrate, schema } from './index.ts';

const WS = '00000000-0000-0000-0000-0000000f03c0' as WorkspaceId;
const ANU = '00000000-0000-0000-0000-0000000f03c1' as UserId;
const MARK = 'marked-7f3a';

const pg = oncePostgres();
let server: PgServer;
let url: string;
let db: Db;
const inside = <T>(fn: (tx: DbTx) => Promise<T>): Promise<T> => db.withWorkspace(WS, ANU, fn);
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const pid = async (tx: DbTx): Promise<unknown> => (await tx.raw('SELECT pg_backend_pid() AS pid'))[0]?.pid;
const addHelper = (name: string) => ({ workspaceId: WS, name, trade: 'web' as const, job: 'j', short: 's' });
const named = async (names: readonly string[]): Promise<readonly unknown[]> =>
  (await inside((tx) => tx.raw('SELECT name FROM helpers WHERE name = ANY ($1) ORDER BY name', [names]))).map(
    (row) => row.name,
  );

beforeAll(async () => {
  server = pg();
  const urls = server.createDb('clean');
  url = urls.appWebUrl;
  await migrate({ connectionString: urls.ownerUrl, appWebPassword: APP_WEB_PASS });
  db = createDb({ connectionString: url, max: 1 });
  await db.withSignIn((tx) => tx.insert(schema.users).values({ id: ANU, email: 'anu@x.test', displayName: 'Anu' }));
  await inside(async (tx) => {
    await tx.raw(
      "INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by) VALUES ($1, 'c', 'c', 'personal', 1, 1, 1, $2)",
      [WS, ANU],
    );
    await tx.raw("INSERT INTO memberships (workspace_id, user_id, role) VALUES ($1, $2, 'owner')", [WS, ANU]);
  });
}, 60_000);
afterAll(() => db?.close());

describe('what stays on a connection', () => {
  const LEFT = `SELECT (SELECT count(*)::int FROM pg_class WHERE relnamespace = pg_my_temp_schema()) AS tables,
    (SELECT count(*)::int FROM pg_cursors WHERE is_holdable) AS cursors,
    (SELECT count(*)::int FROM pg_listening_channels()) AS channels,
    (SELECT count(*)::int FROM pg_prepared_statements WHERE statement LIKE '%${MARK}%') AS statements,
    (SELECT count(*)::int FROM pg_locks WHERE locktype = 'advisory' AND pid = pg_backend_pid()) AS locks,
    current_setting('app.note', true) AS note`;
  const leave = async (tx: DbTx): Promise<void> => {
    for (const statement of [
      `CREATE TEMP TABLE kept AS SELECT '${MARK}' AS x`,
      `DECLARE c CURSOR WITH HOLD FOR SELECT '${MARK}'`,
      'LISTEN kept',
      `PREPARE p AS SELECT '${MARK}'`,
      'SELECT pg_advisory_lock(1)',
      `SET app.note = '${MARK}'`,
    ])
      await tx.raw(statement);
  };
  const clean = { tables: 0, cursors: 0, channels: 0, statements: 0, locks: 0 };
  const seen = async (): Promise<unknown> => {
    const [row] = await db.withSignIn((tx) => tx.raw(LEFT));
    expect(row?.note || null).toBeNull();
    const { note: _, ...rest } = row ?? {};
    return rest;
  };

  it('is nothing, when it went well', async () => {
    await inside(leave);
    expect(await seen()).toEqual(clean);
  });

  it.each([
    ["DECLARE c CURSOR WITH HOLD FOR SELECT 'x'"],
    ['LISTEN kept'],
    ['SELECT pg_advisory_lock(1)'],
    ["SET app.note = 'x'"],
  ])('is nothing on the same connection after %s', async (statement) => {
    const before = await inside(async (tx) => {
      await tx.raw(statement);
      return pid(tx);
    });
    expect(await seen()).toEqual(clean);
    expect(await inside(pid)).toBe(before);
  });

  it('is nothing, after a throw, a fault and a timeout that came behind a COMMIT', async () => {
    const ends: readonly ((tx: DbTx) => Promise<unknown>)[] = [
      () => Promise.reject(new Error('broke')),
      (tx) => tx.raw('SELECT 1 / 0'),
      (tx) => tx.raw("SET statement_timeout = '5ms'").then(() => tx.raw('SELECT pg_sleep(1)')),
    ];
    for (const end of ends) {
      const work = inside(async (tx) => {
        await leave(tx);
        await tx.raw('COMMIT');
        await end(tx);
      });
      await expect(work).rejects.toThrow();
      expect(await seen()).toEqual(clean);
    }
  });

  it('is a named statement, which goes on working, but none with a value written in it', async () => {
    const open = async (tx: DbTx, value: unknown) =>
      tx
        .select({ slug: schema.workspaces.slug })
        .from(schema.workspaces)
        .where(sql`${value} = ${value}`)
        .prepare('mine');
    const first = await inside(async (tx) => ({ rows: await (await open(tx, 'a')).execute(), pid: await pid(tx) }));
    const second = await inside(async (tx) => ({ rows: await (await open(tx, 'b')).execute(), pid: await pid(tx) }));
    expect(second).toEqual(first);
    await inside((tx) => tx.raw(`PREPARE written AS SELECT '${MARK}'`));
    expect(await inside(pid)).not.toBe(first.pid);
  });
});

describe('inner transactions', () => {
  const risky = (tx: DbTx, name: string, fails = false): Promise<string> =>
    tx.transaction(async (inner) => {
      await inner.insert(schema.helpers).values(addHelper(name));
      await pause(5);
      if (fails) throw new Error(`${name} is refused`);
      return name;
    });

  it('beside each other, and beside plain queries, keep what each said is saved', async () => {
    await inside(async (tx) => {
      const all = [
        risky(tx, 'a1'),
        risky(tx, 'a2', true),
        tx.insert(schema.helpers).values(addHelper('a3')),
        risky(tx, 'a4', true),
        tx.raw("INSERT INTO helpers (workspace_id, name, trade, job, short) VALUES ($1, 'a5', 'web', 'j', 's')", [WS]),
        risky(tx, 'a6'),
      ];
      const said = (await Promise.allSettled(all)).map(({ status }) => status);
      expect(said).toEqual(['fulfilled', 'rejected', 'fulfilled', 'rejected', 'fulfilled', 'fulfilled']);
    });
    expect(await named(['a1', 'a2', 'a3', 'a4', 'a5', 'a6'])).toEqual(['a1', 'a3', 'a5', 'a6']);
  });

  it('hold inner ones of their own, and take the outer tx for theirs', async () => {
    await inside(async (tx) => {
      await tx.transaction(async (inner) => {
        const deep = (name: string, fails: boolean) =>
          inner.transaction(async () => {
            await tx.insert(schema.helpers).values(addHelper(name));
            if (fails) throw new Error('refused');
          });
        await Promise.allSettled([deep('b1', false), deep('b2', true), deep('b3', false)]);
      });
      await tx.transaction(() => risky(tx, 'b4').then(() => Promise.reject(new Error('refused')))).catch(() => {});
    });
    expect(await named(['b1', 'b2', 'b3', 'b4'])).toEqual(['b1', 'b3']);
  });

  it('that nobody waited for are whole or not there, and none begins after the end', async () => {
    const late: Promise<string>[] = [];
    await inside(async (tx) => {
      late.push(risky(tx, 'c1'), risky(tx, 'c2'));
      await tx.raw('SELECT 1');
    });
    const said = await Promise.allSettled(late);
    const saved = said.flatMap((one) => (one.status === 'fulfilled' ? [one.value] : []));
    expect(await named(['c1', 'c2'])).toEqual(saved);
  });

  it('refuse a query that comes after them', async () => {
    await inside(async (tx) => {
      let late: Promise<unknown> = Promise.resolve();
      await tx.transaction(async () => {
        late = pause(20).then(() => tx.raw('SELECT 1'));
        late.catch(() => {});
      });
      await expect(late).rejects.toThrow('This transaction is over');
    });
  });
});

it.each([['ROLLBACK'], ['ROLLBACK AND CHAIN'], ['ROLLBACK; BEGIN'], ['COMMIT']])(
  'never says saved after the work ended its own transaction with %s',
  async (end) => {
    const work = inside(async (tx) => {
      await tx.insert(schema.helpers).values(addHelper('lost'));
      await tx.raw(end);
    });
    await expect(work).rejects.toThrow('ended its own transaction');
  },
);

it('lets the work go back to a savepoint of its own', async () => {
  await inside(async (tx) => {
    await tx.raw('SAVEPOINT mine');
    await tx.raw('ROLLBACK TO SAVEPOINT mine');
  });
});

describe('an error', () => {
  const faultOf = (fn: (tx: DbTx) => Promise<unknown>): Promise<unknown> =>
    db.withSignIn(fn).then(
      () => 'no fault',
      (thrown: unknown) => thrown,
    );
  const token = { userId: ANU, token: MARK, expiresAt: '2027-01-06T00:00:00Z' };

  it('has the statement, the code and the constraint of a row that is there already, and not its key', async () => {
    const fault = await faultOf(async (tx) => {
      await tx.insert(schema.authSessions).values(token);
      await tx.insert(schema.authSessions).values(token);
    });
    expect(inspect(fault, { depth: 10 })).not.toContain(MARK);
    expect(fault).toMatchObject({
      message: expect.stringContaining('insert into "auth_sessions"'),
      cause: { code: '23505', table: 'auth_sessions', constraint: expect.stringContaining('token') },
    });
  });

  it.each<[string, (tx: DbTx) => Promise<unknown>]>([
    ['a value of the wrong kind', (tx) => tx.raw('SELECT $1::uuid', [MARK])],
    ['the same through Drizzle', (tx) => tx.select().from(schema.users).where(eq(schema.users.id, MARK))],
    ['a value with quotes in it', (tx) => tx.raw('SELECT $1::int[]', [`{"a": "${MARK}" "b"}`])],
    ['one of many', (tx) => tx.raw('SELECT $1::uuid[]', [[ANU, MARK]])],
    ['a value written in the statement', (tx) => tx.raw(`SELECT '${MARK}'::int`)],
    ['the same with a comment before it', (tx) => tx.raw(`-- it's\nSELECT '${MARK}'::int`)],
    ['the same with escapes', (tx) => tx.raw(`SELECT E'it\\'s ${MARK}'::int`)],
    ['the same in dollars', (tx) => tx.raw(`SELECT $a$it's ${MARK}$a$::int`)],
    ['a row that breaks a rule', (tx) => tx.raw('INSERT INTO users (email, display_name) VALUES ($1, NULL)', [MARK])],
    ['a prepared one', (tx) => tx.select().from(schema.users).where(eq(schema.users.id, MARK)).prepare('p').execute()],
    ['a relational one', (tx) => tx.query.users.findMany({ where: eq(schema.users.id, MARK) })],
    ['an inner one', (tx) => tx.transaction((inner) => inner.execute(sql`SELECT ${MARK}::uuid`))],
  ])('has no value: %s', async (_, work) => {
    const fault = await faultOf(work);
    expect(fault).toBeInstanceOf(Error);
    expect(inspect(fault, { depth: 10, showHidden: true })).not.toContain(MARK);
    expect(inspect(fault, { depth: 10 })).toMatch(/code: '2[23]/);
  });

  it('keeps the names that Postgres says', async () => {
    const fault = await faultOf((tx) => tx.raw('SELECT nope FROM users WHERE email = $1', [MARK]));
    expect(fault).toMatchObject({
      message: 'column "nope" does not exist',
      code: '42703',
      statement: 'SELECT nope FROM users WHERE email = $1',
    });
  });
});

it('ends the wait of a door inside a door when no connection is left, and lives on', async () => {
  const small = createDb({ connectionString: url, max: 1, connectTimeoutMs: 100 });
  try {
    const work = small.withSignIn(() => small.withSignIn((tx) => tx.raw('SELECT 1')));
    await expect(work).rejects.toThrow('A door opened inside another one takes a second connection');
    expect(await small.withSignIn((tx) => tx.raw('SELECT 1 AS one'))).toEqual([{ one: 1 }]);
  } finally {
    await small.close();
  }
});
