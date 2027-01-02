import type { UserId } from '@app/protocol';
import type { Agreed } from '../domain/papers.ts';
import type { Agreements, Arrival, People } from '../domain/ports.ts';
import type { SignInDoor } from './door.ts';

export class PeopleInPostgres implements People {
  readonly #door: SignInDoor;

  constructor(door: SignInDoor) {
    this.#door = door;
  }

  add({ email, name, imageUrl, isConfirmed }: Arrival): Promise<{ id: UserId; isNew: boolean }> {
    return this.#door.run(async (tx) => {
      const [made] = await tx.raw<{ id: UserId }>(
        `INSERT INTO users (email, display_name, image_url, email_verified) VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO NOTHING RETURNING id`,
        [email, name, imageUrl, isConfirmed],
      );
      if (made) return { id: made.id, isNew: true };
      const [there] = await tx.raw<{ id: UserId }>('SELECT id FROM users WHERE email = $1', [email]);
      if (!there) throw new Error('This address is taken, and nobody has it.');
      return { id: there.id, isNew: false };
    });
  }

  find(user: UserId): Promise<{ email: string; name: string } | undefined> {
    return this.#door.run(async (tx) => {
      const [person] = await tx.raw<{ email: string; name: string }>(
        'SELECT email, display_name AS name FROM users WHERE id = $1',
        [user],
      );
      return person;
    });
  }
}

export class AgreementsInPostgres implements Agreements {
  readonly #door: SignInDoor;

  constructor(door: SignInDoor) {
    this.#door = door;
  }

  of(user: UserId): Promise<readonly Agreed[]> {
    return this.#door.run((tx) =>
      tx.raw<Agreed>('SELECT document, version FROM agreements WHERE user_id = $1', [user]),
    );
  }

  async add(user: UserId, agreed: readonly Agreed[]): Promise<void> {
    if (agreed.length === 0) return;
    const columns = [agreed.map(({ document }) => document), agreed.map(({ version }) => version)];
    await this.#door.run((tx) =>
      tx.raw(
        `INSERT INTO agreements (user_id, document, version) SELECT $1, document, version
         FROM unnest($2::text[], $3::text[]) AS yes (document, version) ON CONFLICT DO NOTHING`,
        [user, ...columns],
      ),
    );
  }
}
