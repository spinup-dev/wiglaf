import type { UserId, WorkspaceId } from '@app/protocol';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APP_WEB_PASS, oncePostgres, type PgServer } from '../../../tests/packets/F03/pg.ts';
import { createDb, type Db, type DbTx, migrate, schema } from './index.ts';

const A = '00000000-0000-0000-0000-0000000f030a' as WorkspaceId;
const B = '00000000-0000-0000-0000-0000000f030b' as WorkspaceId;
const ANU = '00000000-0000-0000-0000-0000000f03a1' as UserId;
const BEN = '00000000-0000-0000-0000-0000000f03b1' as UserId;

const pg = oncePostgres();
let server: PgServer;
let urls: { name: string; ownerUrl: string; appWebUrl: string };
// One connection, so that each transaction gets the one that the last had.
let db: Db;

const makeWorkspace = (ws: WorkspaceId, user: UserId, name: string): Promise<unknown> =>
  db.withWorkspace(ws, user, async (tx) => {
    await tx.raw(
      "INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by) VALUES ($1, $2, $2, 'personal', 1, 1, 1, $3)",
      [ws, name, user],
    );
    await tx.raw("INSERT INTO memberships (workspace_id, user_id, role) VALUES ($1, $2, 'owner')", [ws, user]);
  });
const slugs = async (tx: DbTx): Promise<string[]> =>
  (await tx.select({ slug: schema.workspaces.slug }).from(schema.workspaces)).map((row) => row.slug);

beforeAll(async () => {
  server = pg();
  urls = server.createDb('doors');
  await migrate({ connectionString: urls.ownerUrl, appWebPassword: APP_WEB_PASS });
  db = createDb({ connectionString: urls.appWebUrl, max: 1, statementTimeoutMs: 2_000 });
  await db.withSignIn((tx) =>
    tx.insert(schema.users).values([
      { id: ANU, email: 'anu@x.test', displayName: 'Anu' },
      { id: BEN, email: 'ben@x.test', displayName: 'Ben' },
    ]),
  );
  await makeWorkspace(A, ANU, 'a');
  await makeWorkspace(B, BEN, 'b');
}, 60_000);
afterAll(() => db?.close());

describe('the doors', () => {
  it('shows each caller only their own rows, through Drizzle and through raw()', async () => {
    expect(await db.withWorkspace(A, ANU, slugs)).toEqual(['a']);
    expect(await db.withWorkspace(B, BEN, slugs)).toEqual(['b']);
    expect(await db.withWorkspace(B, BEN, (tx) => tx.raw('SELECT slug FROM workspaces'))).toEqual([{ slug: 'b' }]);
  });

  it('refuses a query that is sent after its transaction, so it never runs inside the next customer', async () => {
    const kept = await db.withWorkspace(A, ANU, async (tx) => ({ tx }));
    await db.withWorkspace(B, BEN, async () => {
      await expect(kept.tx.raw('SELECT slug FROM workspaces')).rejects.toThrow('This transaction is over');
      await expect(slugs(kept.tx)).rejects.toMatchObject({ cause: { message: /This transaction is over/ } });
    });
  });

  it('starts clean after someone set things for the whole connection', async () => {
    await db.withWorkspace(A, ANU, (tx) =>
      tx.raw("SELECT set_config('app.workspace_id', $1, false), set_config('app.user_id', $2, false)", [A, ANU]),
    );
    const seen = (tx: DbTx) => tx.raw('SELECT app_ws() AS ws, app_user_id() AS person');
    expect(await db.withSignIn(seen)).toEqual([{ ws: null, person: null }]);
    expect(await db.withCatalog(seen)).toEqual([{ ws: null, person: null }]);
    expect(await db.withWorkspace(null, null, slugs)).toEqual([]);
  });

  it('says so when a swallowed fault kept a transaction from being saved', async () => {
    const work = db.withWorkspace(A, ANU, async (tx) => {
      await tx.update(schema.workspaces).set({ name: 'lost' }).where(eq(schema.workspaces.id, A));
      await tx.raw('SELECT 1 / 0').catch(() => undefined);
    });
    await expect(work).rejects.toThrow('nothing was saved');
    expect(await db.withWorkspace(A, ANU, (tx) => tx.raw('SELECT name FROM workspaces'))).toEqual([{ name: 'a' }]);
  });

  it('stops a statement at its time', async () => {
    const quick = createDb({ connectionString: urls.appWebUrl, max: 1, statementTimeoutMs: 50 });
    try {
      await expect(quick.withSignIn((tx) => tx.raw('SELECT pg_sleep(5)'))).rejects.toThrow('statement timeout');
      expect(await quick.withWorkspace(A, ANU, slugs)).toEqual(['a']);
    } finally {
      await quick.close();
    }
  });

  it('lives on when Postgres drops the connection, in the middle and between two', async () => {
    const drop = (): unknown =>
      server.psql(urls.name, "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename = 'app_web';");
    const cut = db.withWorkspace(A, ANU, async (tx) => {
      drop();
      await tx.raw('SELECT 1');
    });
    await expect(cut).rejects.toThrow();
    expect(await db.withWorkspace(A, ANU, slugs)).toEqual(['a']);
    drop();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await db.withWorkspace(B, BEN, slugs)).toEqual(['b']);
  });
});

describe('migrate', () => {
  it('runs once when two programs start together', async () => {
    const { ownerUrl } = server.createDb('two_at_once');
    const both = await Promise.all([migrate({ connectionString: ownerUrl }), migrate({ connectionString: ownerUrl })]);
    expect(both.map(({ applied }) => applied.length).sort()).toEqual([0, 2]);
  });

  it('keeps its list out of reach of a request', async () => {
    const read = db.withWorkspace(A, ANU, (tx) => tx.raw('SELECT name FROM migrations.applied'));
    await expect(read).rejects.toThrow('permission denied');
  });
});
