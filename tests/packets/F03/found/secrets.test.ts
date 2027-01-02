// INV-13: "No key gets out, anywhere ... search every prompt, log". When a statement made with Drizzle fails, the error's own
// message holds every value of it. So a sign-in that meets a timeout or a lost connection writes the session's key into
// whatever takes the error: the log, the trace, the answer.
import { inspect } from 'node:util';
import { beforeAll, expect, it } from 'vitest';
import { type DbTx, openDbPackage } from '../built.ts';
import { oncePostgres } from '../pg.ts';
import { makeWorld, type World, withDoors } from './kit.ts';

type Inserts = DbTx & { insert: (table: unknown) => { values: (row: Record<string, unknown>) => Promise<unknown> } };

const MARK = 'marked-session-key-7f3a';
const NOBODY = '00000000-0000-0000-0000-0000000c0fff';
const pg = oncePostgres();
let world: World;
beforeAll(async () => {
  world = await makeWorld(pg(), 'found_secrets');
}, 90_000);

it.each([
  [
    'Drizzle',
    (tx: DbTx, schema: Record<string, unknown>) =>
      (tx as Inserts)
        .insert(schema.authSessions)
        .values({ userId: NOBODY, token: MARK, expiresAt: '2027-01-06T00:00:00Z' }),
  ],
  [
    'raw()',
    (tx: DbTx) =>
      tx.raw("INSERT INTO auth_sessions (user_id, token, expires_at) VALUES ($1, $2, '2027-01-06T00:00:00Z')", [
        NOBODY,
        MARK,
      ]),
  ],
])('keeps the key of a session out of the error when saving it fails, through %s', async (_, save) => {
  const { schema } = await openDbPackage();
  const fault = await withDoors(world, 1, (db) =>
    db.withSignIn((tx) => save(tx, schema)).catch((thrown: unknown) => thrown),
  );
  expect(fault).toBeInstanceOf(Error);
  expect(inspect(fault, { depth: 10 })).not.toContain(MARK);
});
