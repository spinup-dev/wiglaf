import type { DbTx } from '@app/db';
import type { Clock, Millis } from '@app/protocol';
import { type Note, noteSchema } from '../domain/note.ts';
import type { AskedLink, Tries } from '../domain/ports.ts';
import { COUNTED_FOR_MS, MOST_TRIES } from '../domain/tries.ts';
import type { SignInDoor } from './door.ts';
import type { Seal } from './secrets.ts';

type Options = { readonly door: SignInDoor; readonly clock: Clock; readonly seal: Seal };

// Rows in auth_verifications, the one table for what ends by itself. asked:<address>:<link> and wrong:<network>, both only as hashes.
const ASKED = 'asked';
const WRONG = 'wrong';
const LINK_LENGTH = 64;

/** When the oldest of the last ten stops counting. Then there are nine, and one more may come. */
const fullUntil = async (tx: DbTx, key: string, now: Millis): Promise<Millis | undefined> => {
  const [tenth] = await tx.raw<{ until: number }>(
    `SELECT (extract(epoch FROM expires_at) * 1000)::float8 AS until FROM auth_verifications
     WHERE starts_with(identifier, $1) AND expires_at > $2 ORDER BY expires_at DESC OFFSET $3 LIMIT 1`,
    [key, new Date(now), MOST_TRIES - 1],
  );
  return tenth?.until;
};

export class TriesInPostgres implements Tries {
  readonly #options: Options;

  constructor(options: Options) {
    this.#options = options;
  }

  addressFullUntil(email: string): Promise<Millis | undefined> {
    const { door, clock } = this.#options;
    const key = this.#addressKey(email);
    return door.run(async (tx) => {
      await tx.raw('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
      return fullUntil(tx, key, clock.now());
    });
  }

  networkFullUntil(network: string): Promise<Millis | undefined> {
    const { door, clock } = this.#options;
    return door.run((tx) => fullUntil(tx, this.#networkKey(network), clock.now()));
  }

  addLink({ email, linkHash, note }: AskedLink): Promise<void> {
    return this.#add(`${this.#addressKey(email)}${linkHash}`, JSON.stringify(note));
  }

  noteOf(linkHash: string): Promise<Note | undefined> {
    return this.#options.door.run(async (tx) => {
      const [row] = await tx.raw<{ value: string }>(
        'SELECT value FROM auth_verifications WHERE starts_with(identifier, $1) AND right(identifier, $2) = $3',
        [`${ASKED}:`, LINK_LENGTH, linkHash],
      );
      return row && noteSchema.parse(JSON.parse(row.value));
    });
  }

  async forgetLink(linkHash: string): Promise<void> {
    await this.#options.door.run((tx) =>
      tx.raw('DELETE FROM auth_verifications WHERE starts_with(identifier, $1) AND right(identifier, $2) = $3', [
        ...[`${ASKED}:`, LINK_LENGTH, linkHash],
      ]),
    );
  }

  addWrong(network: string): Promise<void> {
    return this.#add(this.#networkKey(network), '');
  }

  async #add(identifier: string, value: string): Promise<void> {
    const { door, clock } = this.#options;
    const now = clock.now();
    await door.run(async (tx) => {
      await tx.raw('INSERT INTO auth_verifications (identifier, value, expires_at) VALUES ($1, $2, $3)', [
        ...[identifier, value, new Date(now + COUNTED_FOR_MS)],
      ]);
      // Whoever adds one clears away some that are over, so nothing piles up. What somebody else is clearing is left to them.
      await tx.raw(
        `DELETE FROM auth_verifications WHERE id IN
         (SELECT id FROM auth_verifications WHERE expires_at < $1 LIMIT 100 FOR UPDATE SKIP LOCKED)`,
        [new Date(now)],
      );
    });
  }

  #addressKey(email: string): string {
    return `${ASKED}:${this.#options.seal('address', email)}:`;
  }

  #networkKey(network: string): string {
    return `${WRONG}:${this.#options.seal('network', network)}`;
  }
}
