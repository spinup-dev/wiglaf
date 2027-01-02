import type { DbTx } from '@app/db';
import type { Millis } from '@app/protocol';

type Ending = { readonly identifier: string; readonly value: string; readonly endsAt: Millis };

/** A row in auth_verifications, the one table for what ends by itself. */
export const addEnding = async (tx: DbTx, { identifier, value, endsAt }: Ending, now: Millis): Promise<void> => {
  await tx.raw('INSERT INTO auth_verifications (identifier, value, expires_at) VALUES ($1, $2, $3)', [
    ...[identifier, value, new Date(endsAt)],
  ]);
  // Whoever adds one clears away some that are over, so nothing piles up. What somebody else is clearing is left to them.
  await tx.raw(
    `DELETE FROM auth_verifications WHERE id IN
     (SELECT id FROM auth_verifications WHERE expires_at < $1 LIMIT 100 FOR UPDATE SKIP LOCKED)`,
    [new Date(now)],
  );
};
