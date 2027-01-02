import { brand } from '@app/brand';
import type { DbTx } from '@app/db';
import { say } from '@app/i18n';
import type { AgentId, Language, UserId, WorkspaceId } from '@app/protocol';
import { sql } from 'drizzle-orm';
import { FIRST_HELPERS } from '../domain/helpers.ts';
import { FALLBACK_ZONE } from '../domain/note.ts';
import type { Place, Settling } from '../domain/ports.ts';
import { tellable } from './faults.ts';

/** ProductConfig.id of products/assistant.ts, which a service may not read. */
const PRODUCT = 'assistant';
/** invalid_parameter_value */
const UNKNOWN_ZONE = '22023';

/** The same as the door that packages/db opens, inside the transaction that is open. The row rules then count as for any work. */
export const become = (
  tx: DbTx,
  role: 'app_rw' | 'app_auth',
  ws: WorkspaceId | null,
  user: UserId | null,
): Promise<unknown> =>
  tx.raw(
    `SELECT set_config('role', $1, true), set_config('app.workspace_id', $2, true), set_config('app.user_id', $3, true)`,
    [role, ws ?? '', user ?? ''],
  );

/**
 * A person is made as app_auth and their workspace as app_rw, and both have to come or neither. Two doors would be two
 * transactions, so this one takes the other role for a while, and gives it back.
 */
export const asOrdinaryWork = async <T>(tx: DbTx, user: UserId | null, work: () => Promise<T>): Promise<T> => {
  await become(tx, 'app_rw', null, user);
  const result = await work();
  await become(tx, 'app_auth', null, null);
  return result;
};

/** Browsers know new names of time zones before Postgres does. That's no reason to refuse a person. */
export const knownZone = async (tx: DbTx, name: string): Promise<string> => {
  try {
    await tx.transaction((inner) => inner.execute(sql`SELECT now() AT TIME ZONE ${name}`));
    return name;
  } catch (thrown) {
    if (tellable(thrown).code === UNKNOWN_ZONE) return FALLBACK_ZONE;
    throw thrown;
  }
};

export const addAgent = async (tx: DbTx, ws: WorkspaceId, user: UserId): Promise<AgentId> => {
  await tx.raw(
    `INSERT INTO agents (workspace_id, product_id, owner_kind, owner_id, title) VALUES ($1, $2, 'person', $3, $4)
     ON CONFLICT (workspace_id, owner_id, product_id) WHERE owner_kind = 'person' DO NOTHING`,
    [ws, PRODUCT, user, brand.name],
  );
  const agent = await agentIn(tx, ws, user);
  if (!agent) throw new Error('The agent that was just made is not there.');
  return agent;
};

export const agentIn = async (tx: DbTx, ws: WorkspaceId, user: UserId): Promise<AgentId | undefined> => {
  const [agent] = await tx.raw<{ id: AgentId }>(
    `SELECT id FROM agents WHERE workspace_id = $1 AND owner_kind = 'person' AND owner_id = $2 AND product_id = $3`,
    [ws, user, PRODUCT],
  );
  return agent?.id;
};

export const addSettings = (tx: DbTx, ws: WorkspaceId, { user, language, timeZone }: Settling): Promise<unknown> =>
  tx.raw(
    `INSERT INTO user_settings (workspace_id, user_id, language, time_zone) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
    [ws, user, language, timeZone],
  );

export const addMember = (tx: DbTx, ws: WorkspaceId, user: UserId, role: Place['role']): Promise<unknown> =>
  tx.raw('INSERT INTO memberships (workspace_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [
    ...[ws, user, role],
  ]);

export const addHelpers = (
  tx: DbTx,
  ws: WorkspaceId,
  reader: { language: Language; timeZone: string },
): Promise<unknown> =>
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
