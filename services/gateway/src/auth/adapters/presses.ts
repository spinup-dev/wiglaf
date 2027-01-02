import type { Clock } from '@app/protocol';
import type { Presses } from '../domain/ports.ts';
import type { SignInDoor } from './door.ts';
import { addEnding } from './ending.ts';
import type { Seal } from './secrets.ts';

type Options = { readonly door: SignInDoor; readonly clock: Clock; readonly seal: Seal };
const KEPT_FOR_MS = 24 * 60 * 60 * 1000;

/** The table `idempotency_keys` needs a workspace, and who answers an invitation may have none yet. */
export class PressesInPostgres implements Presses {
  readonly #options: Options;

  constructor(options: Options) {
    this.#options = options;
  }

  find(key: string): Promise<string | undefined> {
    const { door, clock } = this.#options;
    return door.run(async (tx) => {
      const [kept] = await tx.raw<{ value: string }>(
        'SELECT value FROM auth_verifications WHERE identifier = $1 AND expires_at > $2',
        [this.#identifier(key), new Date(clock.now())],
      );
      return kept?.value;
    });
  }

  async keep(key: string, answer: string): Promise<void> {
    const { door, clock } = this.#options;
    const now = clock.now();
    const row = { identifier: this.#identifier(key), value: answer, endsAt: now + KEPT_FOR_MS };
    await door.run((tx) => addEnding(tx, row, now));
  }

  #identifier(key: string): string {
    return `press:${this.#options.seal('press', key)}`;
  }
}
