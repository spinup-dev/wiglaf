// Two customers in a fresh database, each with a row in every table that has a workspace_id.
// Anu owns Lantern, Ben owns Kaveri, and Dev is in both.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { UserId, WorkspaceId } from '../../../../contracts/protocol/ids.ts';
import { type Db, type DbTx, openDbPackage } from '../built.ts';
import { APP_WEB_PASS, type PgServer } from '../pg.ts';

export const LANTERN = '00000000-0000-0000-0000-0000000c00a0' as WorkspaceId;
export const KAVERI = '00000000-0000-0000-0000-0000000c00b0' as WorkspaceId;
export const ANU = '00000000-0000-0000-0000-0000000c00a1' as UserId;
export const BEN = '00000000-0000-0000-0000-0000000c00b1' as UserId;
export const DEV = '00000000-0000-0000-0000-0000000c00d1' as UserId;

const FULL = readFileSync(join(import.meta.dirname, 'full.sql'), 'utf8');

const furnish = (db: Db, ws: WorkspaceId, owner: UserId, slug: string): Promise<unknown> =>
  db.withWorkspace(ws, owner, async (tx) => {
    await tx.raw(
      "INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by) VALUES ($1, $2, $2, 'team', 20, 5, 2, $3)",
      [ws, slug, owner],
    );
    await tx.raw("INSERT INTO memberships (workspace_id, user_id, role) VALUES ($1, $2, 'owner'), ($1, $3, 'admin')", [
      ws,
      owner,
      DEV,
    ]);
    await tx.raw(FULL);
  });

export type World = { readonly name: string; readonly ownerUrl: string; readonly appWebUrl: string };

/** Makes the two customers, and gives what opens the database again. */
export const makeWorld = async (server: PgServer, name: string): Promise<World> => {
  const { createDb, migrate } = await openDbPackage();
  const world = server.createDb(name);
  await migrate({ connectionString: world.ownerUrl, appWebPassword: APP_WEB_PASS });
  const db = createDb({ connectionString: world.appWebUrl, max: 1 });
  try {
    await db.withSignIn((tx) =>
      tx.raw(
        "INSERT INTO users (id, email, display_name) VALUES ($1, 'anu@x.test', 'Anu'), ($2, 'ben@x.test', 'Ben'), ($3, 'dev@x.test', 'Dev')",
        [ANU, BEN, DEV],
      ),
    );
    await furnish(db, LANTERN, ANU, 'lantern');
    await furnish(db, KAVERI, BEN, 'kaveri');
  } finally {
    await db.close();
  }
  return world;
};

/** Opens the doors to this database, and shuts them when the work is done or broke. */
export const withDoors = async <T>(world: World, max: number, work: (db: Db) => Promise<T>): Promise<T> => {
  const { createDb } = await openDbPackage();
  const db = createDb({ connectionString: world.appWebUrl, max });
  try {
    return await work(db);
  } finally {
    await db.close();
  }
};

/** The code Postgres gave a fault, also when Drizzle wrapped it. '' when nothing went wrong. */
export const codeOf = async (work: Promise<unknown>): Promise<string> => {
  try {
    await work;
    return '';
  } catch (fault) {
    const { code, cause } = fault as { code?: string; cause?: { code?: string } };
    return code ?? cause?.code ?? String(fault);
  }
};

export const slugs = async (tx: DbTx): Promise<readonly string[]> =>
  (await tx.raw<{ slug: string }>('SELECT slug FROM workspaces ORDER BY slug')).map(({ slug }) => slug);
