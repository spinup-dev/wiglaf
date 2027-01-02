// What held, on shared connections: many customers at once, work that breaks in every way, SQL that ends or leaves its own
// transaction, and the migrator when it's killed, doubled or fed a broken file.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import type { UserId, WorkspaceId } from '../../../../contracts/protocol/ids.ts';
import { type Db, type DbTx, dbDoorPath, openDbPackage } from '../built.ts';
import { APP_WEB_PASS, oncePostgres } from '../pg.ts';
import { ANU, BEN, codeOf, KAVERI, LANTERN, makeWorld, slugs, type World, withDoors } from './kit.ts';

const pg = oncePostgres();
let world: World;
beforeAll(async () => {
  world = await makeWorld(pg(), 'found_holds');
}, 90_000);

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const WHO = 'SELECT current_user AS role, app_ws() AS ws, app_user_id() AS person';
const dropAll = (): unknown =>
  pg().psql('postgres', "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename = 'app_web';");

type Customer = { readonly ws: WorkspaceId; readonly user: UserId; readonly slug: string };
const CUSTOMERS: readonly Customer[] = [
  { ws: LANTERN, user: ANU, slug: 'lantern' },
  { ws: KAVERI, user: BEN, slug: 'kaveri' },
];
/** Every way a transaction can end badly. Each leaves the name 'broken' behind if anything of it is kept. */
const BREAKS: readonly ((tx: DbTx) => Promise<unknown>)[] = [
  () => Promise.reject(new Error('the work broke')),
  (tx) => tx.raw('SELECT 1 / 0'),
  (tx) => tx.raw('SELECT 1 / 0').catch(() => undefined),
  (tx) => tx.raw("SET LOCAL statement_timeout = '5ms'").then(() => tx.raw('SELECT pg_sleep(1)')),
  (tx) => tx.raw('SELECT pg_terminate_backend(pg_backend_pid())'),
  (tx) => Promise.all([tx.raw('SELECT 1 / 0'), pause(3).then(() => tx.raw("UPDATE workspaces SET name = 'broken'"))]),
];

const breakOff = async (
  db: Db,
  { ws, user }: Customer,
  work: (tx: DbTx) => Promise<unknown>,
): Promise<string | null> => {
  const ended = await codeOf(
    db.withWorkspace(ws, user, async (tx) => {
      await tx.raw("UPDATE workspaces SET name = 'broken'");
      await work(tx);
    }),
  );
  return ended === '' ? 'a broken one was called saved' : null;
};
const lookAround = async (db: Db, { ws, user, slug }: Customer): Promise<string | null> => {
  const seen = await db.withWorkspace(ws, user, async (tx) => [
    await tx.raw(WHO),
    await slugs(tx),
    await tx.raw<{ name: string }>('SELECT name FROM helpers'),
  ]);
  const got = JSON.stringify(seen);
  return got === JSON.stringify([[{ role: 'app_rw', ws, person: user }], [slug], [{ name: ws }]]) ? null : got;
};

describe('one pool, two customers', () => {
  it('gives each only their own in 1,500 transactions, 40 at once over 3 connections, while others break', async () => {
    const wrong: string[] = [];
    await withDoors(world, 3, async (db) => {
      const step = async (i: number): Promise<void> => {
        const customer = CUSTOMERS[i % 2] as Customer;
        const breaks = BREAKS[i % 23];
        const fault = await (breaks ? breakOff(db, customer, breaks) : lookAround(db, customer));
        if (fault) wrong.push(`${i}: ${fault}`);
      };
      let next = 0;
      const worker = async (): Promise<void> => {
        while (next < 1500) {
          next += 1;
          await step(next);
        }
      };
      await Promise.all(Array.from({ length: 40 }, worker));
    });
    expect(wrong).toEqual([]);
    const names = pg().psql(world.name, 'COPY (SELECT name FROM workspaces ORDER BY 1) TO STDOUT;');
    expect(names.out.trim().split('\n')).toEqual(['kaveri', 'lantern']);
  }, 90_000);

  it('goes on after Postgres dropped every connection in the middle of the work', async () => {
    await withDoors(world, 4, async (db) => {
      const cut = CUSTOMERS.map(({ ws, user }) =>
        codeOf(
          db.withWorkspace(ws, user, async (tx) => {
            await tx.raw("UPDATE workspaces SET name = 'broken'");
            dropAll();
            await tx.raw('SELECT 1');
          }),
        ),
      );
      expect(await Promise.all(cut)).not.toContain('');
      for (const { ws, user, slug } of CUSTOMERS) {
        const rows = await db.withWorkspace(ws, user, (tx) => tx.raw('SELECT slug, name FROM workspaces'));
        expect(rows).toEqual([{ slug, name: slug }]);
      }
    });
  });

  it('runs nothing that comes after the end, also in the moment of the COMMIT', async () => {
    await withDoors(world, 1, async (db) => {
      const late: Promise<string>[] = [];
      await db.withWorkspace(LANTERN, ANU, async (tx) => {
        for (let i = 0; i < 30; i += 1) {
          void pause(i).then(() => late.push(codeOf(tx.raw("UPDATE workspaces SET name = 'broken' WHERE false"))));
        }
        await pause(2);
      });
      const others = Array.from({ length: 10 }, () => db.withWorkspace(KAVERI, BEN, slugs));
      expect(await Promise.all(others)).toEqual(Array.from({ length: 10 }, () => ['kaveri']));
      await pause(60);
      const answers = await Promise.all(late);
      expect(answers).toHaveLength(30);
      expect(answers.filter((code) => !/^$|42501|This transaction is over/.test(code))).toEqual([]);
      expect(answers.filter((code) => /This transaction is over/.test(code)).length).toBeGreaterThan(10);
    });
  });
});

describe('SQL that leaves its own transaction', () => {
  it.each([['COMMIT'], ['ROLLBACK'], ['RESET ROLE'], ['SET ROLE NONE'], ['COMMIT AND CHAIN'], ['COMMIT; BEGIN']])(
    'after %s the program has no right to any row, and the next customer starts clean',
    async (sql) => {
      await withDoors(world, 1, async (db) => {
        const after = db.withWorkspace(LANTERN, ANU, async (tx) => {
          await tx.raw(sql);
          return slugs(tx);
        });
        expect(await codeOf(after)).toBe('42501');
        expect(await db.withWorkspace(KAVERI, BEN, (tx) => tx.raw(WHO))).toEqual([
          { role: 'app_rw', ws: KAVERI, person: BEN },
        ]);
      });
    },
  );

  it.each([['app_lookup'], ['app_owner'], ['postgres']])('never becomes %s', async (role) => {
    await withDoors(world, 1, async (db) => {
      expect(await codeOf(db.withWorkspace(LANTERN, ANU, (tx) => tx.raw(`SET ROLE ${role}`)))).toMatch(/42501|22023/);
    });
  });

  it('starts clean after a role and a workspace were set for the whole connection', async () => {
    await withDoors(world, 1, async (db) => {
      for (const role of ['app_rw', 'app_auth', 'app_catalog']) {
        await db.withWorkspace(LANTERN, ANU, (tx) =>
          tx.raw(
            "SELECT set_config('role', $1, false), set_config('app.workspace_id', $2, false), set_config('app.user_id', $3, false)",
            [role, LANTERN, ANU],
          ),
        );
        expect(await db.withWorkspace(KAVERI, BEN, slugs)).toEqual(['kaveri']);
        expect(await db.withWorkspace(null, null, slugs)).toEqual([]);
        expect(await db.withSignIn((tx) => tx.raw(WHO))).toEqual([{ role: 'app_auth', ws: null, person: null }]);
        expect(await db.withCatalog((tx) => tx.raw(WHO))).toEqual([{ role: 'app_catalog', ws: null, person: null }]);
      }
    });
  });
});

describe('a prepared statement that stays on the connection', () => {
  it('is worked out again for the next customer and the next role', async () => {
    await withDoors(world, 1, async (db) => {
      await db.withWorkspace(LANTERN, ANU, (tx) => tx.raw('PREPARE mine AS SELECT slug FROM workspaces'));
      const run = (tx: DbTx) => tx.raw('EXECUTE mine');
      for (let i = 0; i < 8; i += 1) expect(await db.withWorkspace(LANTERN, ANU, run)).toEqual([{ slug: 'lantern' }]);
      for (let i = 0; i < 8; i += 1) expect(await db.withWorkspace(KAVERI, BEN, run)).toEqual([{ slug: 'kaveri' }]);
      expect(await codeOf(db.withSignIn(run))).toBe('42501');
    });
  });
});

describe('a workspace that is none', () => {
  it.each([['nope'], ["' OR true --"], [`${LANTERN}x`]])('gives a fault and no row for %s', async (id) => {
    await withDoors(world, 1, async (db) => {
      expect(await codeOf(db.withWorkspace(id as WorkspaceId, ANU, slugs))).toBe('22P02');
      expect(await db.withWorkspace(KAVERI, BEN, slugs)).toEqual(['kaveri']);
    });
  });

  it('shows nothing for an empty one, or one that does not exist', async () => {
    await withDoors(world, 1, async (db) => {
      expect(await db.withWorkspace('' as WorkspaceId, '' as UserId, slugs)).toEqual([]);
      expect(await db.withWorkspace(ANU as string as WorkspaceId, ANU, slugs)).toEqual([]);
    });
  });
});

describe('the migrator', () => {
  const withFiles = async (files: Record<string, string>, work: (dir: string) => Promise<void>): Promise<void> => {
    const dir = mkdtempSync(join(tmpdir(), 'f03-found-'));
    try {
      for (const [name, sql] of Object.entries(files)) writeFileSync(join(dir, name), sql);
      await work(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const tablesOf = (name: string): string =>
    pg()
      .psql(
        name,
        "COPY (SELECT string_agg(tablename, ' ' ORDER BY 1) FROM pg_tables WHERE schemaname = 'public') TO STDOUT;",
      )
      .out.trim();

  it('keeps the files before a broken one, nothing of the broken one, and goes on once it is mended', async () => {
    const { migrate } = await openDbPackage();
    const { name, ownerUrl } = pg().createDb('found_broken_file');
    const start = { '0001_a.sql': 'CREATE TABLE a (x INT);', '0003_c.sql': 'CREATE TABLE c (x INT);' };
    await withFiles(
      { ...start, '0002_b.sql': 'CREATE TABLE b (x INT); SELECT nope; CREATE TABLE b2 (x INT);' },
      async (dir) => {
        await expect(migrate({ connectionString: ownerUrl, migrationsDir: dir })).rejects.toThrow('0002_b.sql');
      },
    );
    expect(tablesOf(name)).toBe('a');
    await withFiles({ ...start, '0002_b.sql': 'CREATE TABLE b (x INT);' }, async (dir) => {
      const { applied } = await migrate({ connectionString: ownerUrl, migrationsDir: dir });
      expect(applied).toEqual(['0002_b.sql', '0003_c.sql']);
    });
    expect(tablesOf(name)).toBe('a b c');
  });

  it('runs each file once when eight programs start together, and all of them may use the database', async () => {
    const { migrate } = await openDbPackage();
    const { ownerUrl } = pg().createDb('found_eight');
    const one = () => migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });
    const ran = await Promise.all(Array.from({ length: 8 }, one));
    expect(ran.flatMap(({ applied }) => applied)).toEqual(['0001_init.sql', '0002_company.sql']);
  }, 60_000);

  it('leaves nothing of a file, and no lock, when its program is killed halfway', async () => {
    const { migrate } = await openDbPackage();
    const { name, ownerUrl } = pg().createDb('found_killed');
    const slow = { '0001_a.sql': 'CREATE TABLE a (x INT); SELECT pg_sleep(4);' };
    await withFiles(slow, async (dir) => {
      const script = `import { migrate } from ${JSON.stringify(pathToFileURL(dbDoorPath()).href)};
        await migrate({ connectionString: ${JSON.stringify(ownerUrl)}, migrationsDir: ${JSON.stringify(dir)} });`;
      const child = spawn(process.execPath, ['--input-type=module', '-e', script], { stdio: 'ignore' });
      const atWork =
        "COPY (SELECT count(*) FROM pg_stat_activity WHERE datname = 'found_killed' AND query LIKE '%pg_sleep(4)%' AND pid <> pg_backend_pid()) TO STDOUT;";
      await expect.poll(() => pg().psql('postgres', atWork).out.trim(), { timeout: 10_000 }).toBe('1');
      child.kill('SIGKILL');
      await once(child, 'exit');
    });
    await withFiles({ '0001_a.sql': 'CREATE TABLE a (x INT);' }, async (dir) => {
      const { applied } = await migrate({ connectionString: ownerUrl, migrationsDir: dir });
      expect(applied).toEqual(['0001_a.sql']);
    });
    expect(tablesOf(name)).toBe('a');
  }, 60_000);
});
