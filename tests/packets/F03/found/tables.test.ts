// What held: with a row in every table, one customer can't read, change, delete or take another's, and the doors for
// sign-in and the catalog reach only their own tables.
import { beforeAll, describe, expect, it } from 'vitest';
import type { Db, DbTx } from '../built.ts';
import { oncePostgres } from '../pg.ts';
import { ANU, BEN, codeOf, KAVERI, LANTERN, makeWorld, type World, withDoors } from './kit.ts';

const pg = oncePostgres();
let world: World;
let tables: readonly string[];

/** What the owner of the database sees, past every row rule. One value, as JSON. */
const asOwner = <T>(sql: string): T => {
  const ran = pg().psql(world.name, `COPY (${sql}) TO STDOUT;`);
  if (!ran.ok) throw new Error(ran.out);
  return JSON.parse(ran.out.replaceAll('\\\\', '\\')) as T;
};
const fingerprintOf = (ws: string): Record<string, string> =>
  asOwner(
    `SELECT json_object_agg(table_name, sum) FROM (${tables
      .map(
        (table) =>
          `SELECT '${table}' AS table_name, md5(string_agg(t::text, '' ORDER BY t::text)) AS sum FROM ${table} t WHERE workspace_id = '${ws}'`,
      )
      .join(' UNION ALL ')}) AS each_table`,
  );
const columnsOf = (table: string): string =>
  asOwner<string>(
    `SELECT to_json(string_agg(quote_ident(attname), ', ')) FROM pg_attribute WHERE attrelid = '${table}'::regclass AND attnum > 0 AND NOT attisdropped AND attgenerated = ''`,
  );
const asBen = <T>(db: Db, work: (tx: DbTx) => Promise<T>): Promise<T> => db.withWorkspace(KAVERI, BEN, work);
/** How many rows a statement touched, or the code it was refused with. Nothing of it is kept. */
const touched = async (db: Db, sql: string, params: readonly unknown[]): Promise<number | string> => {
  let rows = -1;
  const code = await codeOf(
    asBen(db, async (tx) => {
      rows = (await tx.raw(sql, params)).length;
      throw Object.assign(new Error('undo'), { code: '' });
    }),
  );
  return code || rows;
};
const REFUSED = '42501';

beforeAll(async () => {
  world = await makeWorld(pg(), 'found_tables');
  tables = asOwner<string[]>(
    "SELECT json_agg(c.relname ORDER BY 1) FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'workspace_id' WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace",
  );
}, 90_000);

describe('every table with a workspace', () => {
  it('shows Ben his own row and none of Lantern, and lets him change nothing there', async () => {
    const before = fingerprintOf(LANTERN);
    expect(tables.length).toBeGreaterThan(40);
    await withDoors(world, 1, async (db) => {
      for (const table of tables) {
        const own = await asBen(db, (tx) => tx.raw(`SELECT FROM ${table} WHERE workspace_id = $1`, [KAVERI]));
        expect(own.length, `${table}: Ben's own`).toBeGreaterThan(0);
        expect(await touched(db, `SELECT FROM ${table} WHERE workspace_id <> $1`, [KAVERI]), `${table}: read`).toBe(0);
        const change = `UPDATE ${table} SET workspace_id = workspace_id WHERE workspace_id = $1 RETURNING 1`;
        expect([0, REFUSED], `${table}: change`).toContain(await touched(db, change, [LANTERN]));
        const remove = `DELETE FROM ${table} WHERE workspace_id = $1 RETURNING 1`;
        expect([0, REFUSED], `${table}: delete`).toContain(await touched(db, remove, [LANTERN]));
        const pull = `UPDATE ${table} SET workspace_id = $2 WHERE workspace_id = $1 RETURNING 1`;
        expect([0, REFUSED], `${table}: pull over`).toContain(await touched(db, pull, [LANTERN, KAVERI]));
      }
    });
    expect(fingerprintOf(LANTERN)).toEqual(before);
  }, 60_000);

  it('refuses a row that Ben writes into Lantern, or moves there', async () => {
    await withDoors(world, 1, async (db) => {
      for (const table of tables) {
        const row = asOwner<unknown>(`SELECT to_json(t) FROM ${table} t WHERE workspace_id = '${LANTERN}' LIMIT 1`);
        const names = columnsOf(table);
        const write = `INSERT INTO ${table} (${names}) SELECT ${names} FROM json_populate_record(NULL::${table}, $1)`;
        expect(await touched(db, write, [JSON.stringify(row)]), `${table}: write`).toBe(REFUSED);
        const move = `UPDATE ${table} SET workspace_id = $2 WHERE workspace_id = $1`;
        expect(await touched(db, move, [KAVERI, LANTERN]), `${table}: move`).toBe(REFUSED);
      }
    });
  }, 60_000);

  it('shows nobody anything without a workspace, and Ben only the list of his own ones', async () => {
    await withDoors(world, 1, async (db) => {
      for (const table of tables) {
        const count = `SELECT FROM ${table}`;
        expect(await db.withWorkspace(null, null, (tx) => tx.raw(count)), `${table}: nobody`).toEqual([]);
        const seen = await db.withWorkspace(null, BEN, (tx) => tx.raw(count));
        expect(seen.length, `${table}: Ben`).toBe(table === 'memberships' ? 1 : 0);
      }
    });
  }, 60_000);

  it("does not let Ben overwrite Lantern's row through its id", async () => {
    const before = fingerprintOf(LANTERN);
    const id = asOwner<string>(`SELECT to_json(id) FROM vault_connections WHERE workspace_id = '${LANTERN}'`);
    const sql = `INSERT INTO vault_connections (id, workspace_id, owner_user_id, provider, account_label, external_account_id, enc_access_token)
      VALUES ($1, $2, $3, 'gmail', 'ben', '9', '\\x02') ON CONFLICT (id) DO UPDATE SET account_label = 'ben', workspace_id = $2 RETURNING 1`;
    await withDoors(world, 1, async (db) => expect(await touched(db, sql, [id, KAVERI, BEN])).toBe(REFUSED));
    expect(fingerprintOf(LANTERN)).toEqual(before);
  });
});

describe('functions that look past the row rule', () => {
  it("do nothing to Lantern's money, people or jobs when Ben has their exact ids", async () => {
    const before = fingerprintOf(LANTERN);
    const hold = asOwner<string>(
      `SELECT to_json(reservation_id) FROM budget_reservations WHERE workspace_id = '${LANTERN}' AND status = 'held'`,
    );
    const job = asOwner<string>(`SELECT to_json(id) FROM deletion_jobs WHERE workspace_id = '${LANTERN}'`);
    await withDoors(world, 1, async (db) => {
      const ben = (sql: string, params: readonly unknown[]) => asBen(db, (tx) => tx.raw(sql, params));
      await ben('SELECT release_budget($1)', [hold]);
      expect(await ben('SELECT extend_budget($1) AS went', [hold])).toEqual([{ went: false }]);
      await expect(ben("SELECT settle_budget($1, 1, 1, 'llm', 'p', 'x', $1, 'm')", [hold])).rejects.toThrow(
        'no such hold',
      );
      await ben('SELECT remove_member($1, $2)', [ANU, BEN]);
      await expect(ben('SELECT delete_workspace($1)', [job])).rejects.toThrow('that job is for something else');
      await expect(ben('SELECT delete_person($1)', [job])).rejects.toThrow('that job is for something else');
      expect(await ben('SELECT title FROM find_library($1)', [LANTERN.slice(0, 8)])).not.toContainEqual({
        title: LANTERN,
      });
    });
    expect(fingerprintOf(LANTERN)).toEqual(before);
  });
});

describe('what each role can reach', () => {
  const reachOf = (role: string): readonly string[] =>
    asOwner<string[]>(
      `SELECT COALESCE(json_agg(n.nspname || '.' || c.relname ORDER BY n.nspname, c.relname), '[]') FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind IN ('r', 'v', 'm', 'p') AND n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast') AND has_schema_privilege('${role}', n.oid, 'USAGE')
         AND (has_table_privilege('${role}', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') OR has_any_column_privilege('${role}', c.oid, 'SELECT, INSERT, UPDATE'))`,
    );
  const SIGN_INS = [
    'public.auth_accounts',
    'public.auth_passkeys',
    'public.auth_sessions',
    'public.auth_verifications',
  ];

  it('is its own tables for the sign-in and the catalog, and nothing at all for the program itself', () => {
    expect(reachOf('app_auth')).toEqual(['public.agreements', ...SIGN_INS, 'public.users']);
    expect(reachOf('app_catalog')).toEqual([
      'public.marketplace_items',
      'public.marketplace_versions',
      'public.reports',
    ]);
    expect(reachOf('app_web')).toEqual([]);
  });

  it('is no sign-in and not the list of migrations for ordinary work', () => {
    const reach = reachOf('app_rw');
    expect(reach.length).toBeGreaterThan(40);
    for (const table of [...SIGN_INS, 'migrations.applied']) expect(reach).not.toContain(table);
  });

  it('keeps the functions that look past the row rule to ordinary work', () => {
    const able = asOwner<string[]>(
      `SELECT COALESCE(json_agg(r.name || ' ' || p.proname), '[]') FROM pg_proc p, unnest(ARRAY['app_auth', 'app_catalog', 'app_web']) AS r(name)
       WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef AND has_function_privilege(r.name, p.oid, 'EXECUTE')`,
    );
    expect(able).toEqual([]);
  });

  it('refuses each door the list of migrations, to read and to change', async () => {
    await withDoors(world, 1, async (db) => {
      const ways = [
        'SELECT * FROM migrations.applied',
        "INSERT INTO migrations.applied (name) VALUES ('0003_mine.sql')",
        "UPDATE migrations.applied SET name = 'x'",
        'DELETE FROM migrations.applied',
        'TRUNCATE migrations.applied',
        'DROP TABLE migrations.applied',
        'DROP SCHEMA migrations CASCADE',
        'CREATE TABLE migrations.mine (a INT)',
      ];
      for (const sql of ways) {
        expect(await codeOf(db.withWorkspace(KAVERI, BEN, (tx) => tx.raw(sql))), sql).toBe(REFUSED);
        expect(await codeOf(db.withSignIn((tx) => tx.raw(sql))), sql).toBe(REFUSED);
        expect(await codeOf(db.withCatalog((tx) => tx.raw(sql))), sql).toBe(REFUSED);
      }
    });
    expect(asOwner<number>('SELECT count(*) FROM migrations.applied')).toBe(2);
  });
});
