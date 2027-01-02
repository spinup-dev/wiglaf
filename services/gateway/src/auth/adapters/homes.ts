import type { Db, DbTx } from '@app/db';
import type { PlanLimits, UserId, WorkspaceId } from '@app/protocol';
import { FALLBACK_ZONE } from '../domain/note.ts';
import { FIRST_LANGUAGE } from '../domain/person.ts';
import type { Home, Homes, Place, Reader, Settling } from '../domain/ports.ts';
import type { SignInDoor } from './door.ts';
import { addAgent, addHelpers, addMember, addSettings, agentIn, asOrdinaryWork, become, knownZone } from './rows.ts';

type Options = { readonly door: SignInDoor; readonly db: Pick<Db, 'withWorkspace'>; readonly freePlan: PlanLimits };
type Row<K extends string> = Readonly<Record<K, string>>;

const toPlace = (row: Row<'id' | 'name'> & Pick<Place, 'type' | 'role'>): Place => ({
  ...{ id: row.id as WorkspaceId, name: row.name, type: row.type, role: row.role },
});

export class HomesInPostgres implements Homes {
  readonly #options: Options;

  constructor(options: Options) {
    this.#options = options;
  }

  ownFor(who: Settling): Promise<Home> {
    const { user } = who;
    return this.#options.door.run(async (tx) => {
      // Two that ask for one person's home come one after the other, and the second one finds it.
      await tx.raw('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`home:${user}`]);
      return asOrdinaryWork(tx, user, async () => (await this.#oldest(tx, user)) ?? (await this.#make(tx, who)));
    });
  }

  placesOf(user: UserId): Promise<readonly Place[]> {
    return this.#options.db.withWorkspace(null, user, async (tx) => {
      const rows = await tx.raw<Parameters<typeof toPlace>[0]>(
        `SELECT w.id, w.name, w.type, m.role FROM memberships m JOIN workspaces w ON w.id = m.workspace_id
         WHERE m.user_id = $1 ORDER BY m.joined_at, w.id`,
        [user],
      );
      return rows.map(toPlace);
    });
  }

  readerIn(ws: WorkspaceId, user: UserId): Promise<Reader> {
    return this.#options.db.withWorkspace(ws, user, async (tx) => {
      const [row] = await tx.raw<Reader>(
        'SELECT language, time_zone AS "timeZone" FROM user_settings WHERE user_id = $1',
        [user],
      );
      return row ?? { language: FIRST_LANGUAGE, timeZone: FALLBACK_ZONE };
    });
  }

  async #oldest(tx: DbTx, user: UserId): Promise<Home | undefined> {
    const [place] = await tx.raw<{ ws: WorkspaceId }>(
      'SELECT workspace_id AS ws FROM memberships WHERE user_id = $1 ORDER BY joined_at, workspace_id LIMIT 1',
      [user],
    );
    if (!place) return undefined;
    await become(tx, 'app_rw', place.ws, user);
    const agent = await agentIn(tx, place.ws, user);
    return agent ? { ws: place.ws, agent } : { ws: place.ws };
  }

  async #make(tx: DbTx, asked: Settling): Promise<Home> {
    const who = { ...asked, timeZone: await knownZone(tx, asked.timeZone) };
    const { user, name, timeZone } = who;
    const { freePlan: free } = this.#options;
    const [made] = await tx.raw<{ ws: WorkspaceId }>('SELECT uuidv7() AS ws');
    if (!made) throw new Error('Postgres gave no id.');
    const { ws } = made;
    await become(tx, 'app_rw', ws, user);
    // The slug can't be taken: it's the id, until somebody picks a better one.
    await tx.raw(
      `INSERT INTO workspaces (id, slug, name, type, plan, time_zone, created_by, month_cap_usd, day_cap_usd, task_cap_usd,
         monthly_private_messages, monthly_computer_ms, monthly_browser_ms, storage_bytes, made_apps)
       VALUES ($1::uuid, $1::uuid::text, $2, 'personal', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        ...[ws, name, free.plan, timeZone, user, free.monthUsd, free.dayUsd, free.taskUsd],
        ...[free.privateMessages, free.computerMs, free.browserMs, free.storageBytes, free.madeApps],
      ],
    );
    await addMember(tx, ws, user, 'owner');
    const agent = await addAgent(tx, ws, user);
    await addHelpers(tx, ws, who);
    await addSettings(tx, ws, who);
    return { ws, agent };
  }
}
