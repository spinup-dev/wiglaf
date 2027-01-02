import { brand } from '@app/brand';
import type { Db, DbTx } from '@app/db';
import { say } from '@app/i18n';
import type { AgentId, Language, PlanLimits, UserId, WorkspaceId } from '@app/protocol';
import { sql } from 'drizzle-orm';
import { FIRST_HELPERS } from '../domain/helpers.ts';
import { FALLBACK_ZONE } from '../domain/note.ts';
import { FIRST_LANGUAGE } from '../domain/person.ts';
import type { Home, Homes, Place, Settling } from '../domain/ports.ts';
import type { SignInDoor } from './door.ts';
import { tellable } from './faults.ts';

/** ProductConfig.id of products/assistant.ts, which a service may not read. */
const PRODUCT = 'assistant';
/** invalid_parameter_value */
const UNKNOWN_ZONE = '22023';

type Options = { readonly door: SignInDoor; readonly db: Pick<Db, 'withWorkspace'>; readonly freePlan: PlanLimits };
type Invitation = {
  readonly id: string;
  readonly ws: WorkspaceId;
  readonly role: Place['role'];
  readonly channel: AgentId | null;
};
type Row<K extends string> = Readonly<Record<K, string>>;

/** The same as the door that packages/db opens, inside the transaction that is open. The row rules then count as for any work. */
const become = (tx: DbTx, role: 'app_rw' | 'app_auth', ws: WorkspaceId | null, user: UserId | null): Promise<unknown> =>
  tx.raw(
    `SELECT set_config('role', $1, true), set_config('app.workspace_id', $2, true), set_config('app.user_id', $3, true)`,
    [role, ws ?? '', user ?? ''],
  );

/**
 * A person is made as app_auth and their workspace as app_rw, and both have to come or neither. Two doors would be two
 * transactions, so this one takes the other role for a while, and gives it back.
 */
const asOrdinaryWork = async <T>(tx: DbTx, user: UserId, work: () => Promise<T>): Promise<T> => {
  await become(tx, 'app_rw', null, user);
  const result = await work();
  await become(tx, 'app_auth', null, null);
  return result;
};

/** Browsers know new names of time zones before Postgres does. That's no reason to refuse a person. */
const knownZone = async (tx: DbTx, name: string): Promise<string> => {
  try {
    await tx.transaction((inner) => inner.execute(sql`SELECT now() AT TIME ZONE ${name}`));
    return name;
  } catch (thrown) {
    if (tellable(thrown).code === UNKNOWN_ZONE) return FALLBACK_ZONE;
    throw thrown;
  }
};

const addAgent = async (tx: DbTx, ws: WorkspaceId, user: UserId): Promise<AgentId> => {
  await tx.raw(
    `INSERT INTO agents (workspace_id, product_id, owner_kind, owner_id, title) VALUES ($1, $2, 'person', $3, $4)
     ON CONFLICT (workspace_id, owner_id, product_id) WHERE owner_kind = 'person' DO NOTHING`,
    [ws, PRODUCT, user, brand.name],
  );
  const agent = await agentIn(tx, ws, user);
  if (!agent) throw new Error('The agent that was just made is not there.');
  return agent;
};

const agentIn = async (tx: DbTx, ws: WorkspaceId, user: UserId): Promise<AgentId | undefined> => {
  const [agent] = await tx.raw<{ id: AgentId }>(
    `SELECT id FROM agents WHERE workspace_id = $1 AND owner_kind = 'person' AND owner_id = $2 AND product_id = $3`,
    [ws, user, PRODUCT],
  );
  return agent?.id;
};

const addSettings = (tx: DbTx, ws: WorkspaceId, { user, language, timeZone }: Settling): Promise<unknown> =>
  tx.raw(
    `INSERT INTO user_settings (workspace_id, user_id, language, time_zone) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
    [ws, user, language, timeZone],
  );

const addMember = (tx: DbTx, ws: WorkspaceId, user: UserId, role: Place['role']): Promise<unknown> =>
  tx.raw('INSERT INTO memberships (workspace_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [
    ...[ws, user, role],
  ]);

const addHelpers = (tx: DbTx, ws: WorkspaceId, reader: { language: Language; timeZone: string }): Promise<unknown> =>
  tx.raw(
    `INSERT INTO helpers (workspace_id, name, trade, job, short)
     SELECT $1, name, trade, job, short FROM unnest($2::text[], $3::text[], $4::text[], $5::text[]) AS five (name, trade, job, short)`,
    [
      ws,
      FIRST_HELPERS.map(({ name }) => name),
      FIRST_HELPERS.map(({ trade }) => trade),
      FIRST_HELPERS.map(({ job }) => say(job, reader)),
      FIRST_HELPERS.map(({ short }) => say(short, reader)),
    ],
  );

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

  invitedFor(who: Settling, invitationHash: string): Promise<Home | undefined> {
    const { user, email } = who;
    return this.#options.door.run((tx) =>
      asOrdinaryWork(tx, user, async () => {
        const [invitation] = await tx.raw<Invitation>(
          `SELECT invitation_id AS id, workspace_id AS ws, role, agent_id AS channel
           FROM resolve_invitation(decode($1, 'hex')) WHERE email = $2`,
          [invitationHash, email],
        );
        return invitation && this.#join(tx, who, invitation);
      }),
    );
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

  languageIn(ws: WorkspaceId, user: UserId): Promise<Language> {
    return this.#options.db.withWorkspace(ws, user, async (tx) => {
      const [row] = await tx.raw<{ language: Language }>('SELECT language FROM user_settings WHERE user_id = $1', [
        user,
      ]);
      return row?.language ?? FIRST_LANGUAGE;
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

  async #join(tx: DbTx, who: Settling, { id, ws, role, channel }: Invitation): Promise<Home | undefined> {
    const { user } = who;
    await become(tx, 'app_rw', ws, user);
    const taken = await tx.raw(
      'UPDATE invitations SET accepted_at = now() WHERE id = $1 AND accepted_at IS NULL RETURNING id',
      [id],
    );
    if (taken.length === 0) return undefined;
    await addMember(tx, ws, user, role);
    if (channel)
      await tx.raw(
        'INSERT INTO agent_members (workspace_id, agent_id, user_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
        [...[ws, channel, user]],
      );
    await addSettings(tx, ws, { ...who, timeZone: await knownZone(tx, who.timeZone) });
    // A guest has no chat of their own, only the channel they were asked into.
    return role === 'guest' ? { ws } : { ws, agent: await addAgent(tx, ws, user) };
  }
}
