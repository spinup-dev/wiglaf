import type { DbTx } from '@app/db';
import type { AgentId, InvitationLook, UserId, WorkspaceId } from '@app/protocol';
import type { Home, Invitations, Settling } from '../domain/ports.ts';
import type { SignInDoor } from './door.ts';
import { addAgent, addMember, addSettings, asOrdinaryWork, become, knownZone } from './rows.ts';

type Row = Pick<InvitationLook, 'id' | 'workspace' | 'role' | 'email'> & {
  readonly ws: WorkspaceId;
  readonly channel: AgentId | null;
  readonly invitedBy: string | null;
};

/** The one question that may be asked before a workspace is known. Nothing for one that was used, ran out or was never there. */
const find = async (tx: DbTx, hash: string): Promise<Row | undefined> => {
  const [row] = await tx.raw<Row>(
    `SELECT invitation_id AS id, workspace_id AS ws, workspace_name AS workspace, role, email, agent_id AS channel,
       invited_by AS "invitedBy" FROM resolve_invitation(decode($1, 'hex'))`,
    [hash],
  );
  return row;
};

/** A channel's name is for its people. It's read as the one who invites into it, so it's told only as long as they may see it. */
const channelName = async (tx: DbTx, { id, ws, channel }: Row): Promise<string | undefined> => {
  if (!channel) return undefined;
  await become(tx, 'app_rw', ws, null);
  const [from] = await tx.raw<{ by: UserId | null }>('SELECT invited_by AS by FROM invitations WHERE id = $1', [id]);
  await become(tx, 'app_rw', ws, from?.by ?? null);
  const [agent] = await tx.raw<{ title: string }>('SELECT title FROM agents WHERE id = $1', [channel]);
  return agent?.title;
};

const join = async (tx: DbTx, who: Settling, { id, ws, role, channel }: Row): Promise<Home | undefined> => {
  const { user } = who;
  await become(tx, 'app_rw', ws, user);
  const taken = await tx.raw(
    'UPDATE invitations SET accepted_at = now() WHERE id = $1 AND accepted_at IS NULL AND expires_at > now() RETURNING id',
    [id],
  );
  if (taken.length === 0) return undefined;
  await addMember(tx, ws, user, role);
  if (channel)
    await tx.raw(
      'INSERT INTO agent_members (workspace_id, agent_id, user_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [ws, channel, user],
    );
  await addSettings(tx, ws, { ...who, timeZone: await knownZone(tx, who.timeZone) });
  // A guest has no chat of their own, only the channel they were asked into.
  return role === 'guest' ? { ws } : { ws, agent: await addAgent(tx, ws, user) };
};

export class InvitationsInPostgres implements Invitations {
  readonly #door: SignInDoor;

  constructor(door: SignInDoor) {
    this.#door = door;
  }

  look(hash: string): Promise<InvitationLook | undefined> {
    return this.#door.run((tx) =>
      asOrdinaryWork(tx, null, async () => {
        const row = await find(tx, hash);
        if (!row) return undefined;
        const channel = await channelName(tx, row);
        const { id, workspace, role, email } = row;
        // Who invited may have left since, and then has no name any more.
        return { id, workspace, role, email, invitedBy: row.invitedBy ?? '', ...(channel ? { channel } : {}) };
      }),
    );
  }

  accept(who: Settling, hash: string): Promise<Home | undefined> {
    return this.#door.run((tx) =>
      asOrdinaryWork(tx, who.user, async () => {
        const row = await find(tx, hash);
        return row?.email === who.email ? join(tx, who, row) : undefined;
      }),
    );
  }

  /** It ends now. Its row stays, so that "Send again" finds it. */
  decline(hash: string): Promise<boolean> {
    return this.#door.run((tx) =>
      asOrdinaryWork(tx, null, async () => {
        const row = await find(tx, hash);
        if (!row) return false;
        await become(tx, 'app_rw', row.ws, null);
        const ended = await tx.raw(
          'UPDATE invitations SET expires_at = now() WHERE id = $1 AND accepted_at IS NULL AND expires_at > now() RETURNING id',
          [row.id],
        );
        return ended.length > 0;
      }),
    );
  }
}
