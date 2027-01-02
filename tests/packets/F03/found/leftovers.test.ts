// DAT-3: "A pooled connection never carries a customer over." And the note over ENTER in packages/db/src/doors.ts:
// "nothing that an earlier one left on the connection counts". What an earlier transaction made for the whole connection
// stays there when the pool hands it to the next customer.
import { beforeAll, describe, expect, it } from 'vitest';
import type { DbTx } from '../built.ts';
import { oncePostgres } from '../pg.ts';
import { ANU, BEN, KAVERI, LANTERN, makeWorld, type World, withDoors } from './kit.ts';

const pg = oncePostgres();
let world: World;
beforeAll(async () => {
  world = await makeWorld(pg(), 'found_leftovers');
}, 90_000);

/** Brings a list in, the way a CSV is brought in: first into a table of its own, then from there. */
const bringIn = async (tx: DbTx, names: readonly string[]): Promise<readonly string[]> => {
  await tx.raw('CREATE TEMP TABLE IF NOT EXISTS incoming (name TEXT)');
  await tx.raw('INSERT INTO incoming SELECT unnest($1::text[])', [names]);
  return (await tx.raw<{ name: string }>('SELECT name FROM incoming')).map(({ name }) => name);
};

describe('what one customer leaves on a connection', () => {
  it('SHOWS ANOTHER CUSTOMER: the rows of a temporary table', async () => {
    await withDoors(world, 1, async (db) => {
      await db.withWorkspace(LANTERN, ANU, (tx) => bringIn(tx, ["Lantern's customer"]));
      const seen = await db.withWorkspace(KAVERI, BEN, (tx) => bringIn(tx, ["Kaveri's customer"]));
      expect(seen).toEqual(["Kaveri's customer"]);
    });
  });

  it('SHOWS ANOTHER CUSTOMER: a temporary table with the name of a real one, to an ordinary read', async () => {
    await withDoors(world, 1, async (db) => {
      await db.withWorkspace(LANTERN, ANU, (tx) => tx.raw('CREATE TEMP TABLE helpers AS SELECT * FROM helpers'));
      const seen = await db.withWorkspace(KAVERI, BEN, (tx) => tx.raw('SELECT name FROM helpers'));
      expect(seen).toEqual([{ name: KAVERI }]);
    });
  });

  it('is no time zone that the next one gets its times in', async () => {
    await withDoors(world, 1, async (db) => {
      const zone = (tx: DbTx) => tx.raw("SELECT current_setting('TimeZone') AS zone");
      const before = await db.withWorkspace(KAVERI, BEN, zone);
      await db.withWorkspace(LANTERN, ANU, (tx) => tx.raw("SET TIME ZONE 'Asia/Kolkata'"));
      expect(await db.withWorkspace(KAVERI, BEN, zone)).toEqual(before);
    });
  });

  it('is no lock that nobody can open any more', async () => {
    await withDoors(world, 1, async (db) => {
      await db.withWorkspace(LANTERN, ANU, (tx) => tx.raw('SELECT pg_advisory_lock(703)'));
      await db.withWorkspace(KAVERI, BEN, (tx) => tx.raw('SELECT 1'));
      const left = pg().psql(world.name, "COPY (SELECT count(*) FROM pg_locks WHERE locktype = 'advisory') TO STDOUT;");
      expect(left.out.trim()).toBe('0');
    });
  });
});
