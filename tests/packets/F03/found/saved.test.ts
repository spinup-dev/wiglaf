// packages/db/README.md: "`fn` ends and it's saved, `fn` throws and nothing is", and "To go on after a fault, put the risky
// part in `tx.transaction(...)`". Drizzle gives every inner transaction of one level the same name, so when two run side by
// side, the fault of one takes the other's rows with it, and everyone is told that they're saved.
import { beforeAll, expect, it } from 'vitest';
import { type DbTx, openDbPackage } from '../built.ts';
import { oncePostgres } from '../pg.ts';
import { ANU, LANTERN, makeWorld, type World, withDoors } from './kit.ts';

type Inner = { insert: (table: unknown) => { values: (row: Record<string, unknown>) => Promise<unknown> } };
type WithInner = DbTx & { transaction: <T>(work: (inner: Inner) => Promise<T>) => Promise<T> };

const pg = oncePostgres();
let world: World;
beforeAll(async () => {
  world = await makeWorld(pg(), 'found_saved');
}, 90_000);

const add = async (tx: WithInner, name: string, work: () => Promise<unknown>): Promise<string> => {
  const { schema } = await openDbPackage();
  return tx.transaction(async (inner) => {
    await inner.insert(schema.helpers).values({ workspaceId: LANTERN, name, trade: 'web', job: 'j', short: 's' });
    await work();
    return name;
  });
};
const savedNames = (names: readonly string[]): Promise<readonly { name: string }[]> =>
  withDoors(world, 1, (db) =>
    db.withWorkspace(LANTERN, ANU, (tx) =>
      tx.raw<{ name: string }>('SELECT name FROM helpers WHERE name = ANY ($1) ORDER BY name', [names]),
    ),
  );
const fails = async (): Promise<never> => {
  await new Promise((resolve) => setTimeout(resolve, 20));
  throw new Error('this one is refused');
};

it('keeps what the risky parts that went well wrote, one after the other', async () => {
  await withDoors(world, 1, (db) =>
    db.withWorkspace(LANTERN, ANU, async (tx) => {
      await add(tx as WithInner, 'first', async () => {});
      await add(tx as WithInner, 'second', fails).catch(() => {});
      await add(tx as WithInner, 'third', async () => {});
    }),
  );
  expect(await savedNames(['first', 'second', 'third'])).toEqual([{ name: 'first' }, { name: 'third' }]);
});

it('LOSES DATA: keeps what the risky parts that went well wrote, side by side', async () => {
  const said = await withDoors(world, 1, (db) =>
    db.withWorkspace(LANTERN, ANU, (tx) =>
      Promise.allSettled([
        add(tx as WithInner, 'one', async () => {}),
        add(tx as WithInner, 'two', fails),
        add(tx as WithInner, 'three', async () => {}),
      ]),
    ),
  );
  const saidSaved = said.flatMap((part) => (part.status === 'fulfilled' ? [{ name: part.value }] : []));
  const saved = await savedNames(['one', 'two', 'three']);
  expect(saved).toEqual(expect.arrayContaining(saidSaved));
});
