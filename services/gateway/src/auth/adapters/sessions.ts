import type { DeviceId, UserId } from '@app/protocol';
import type { SessionStore, SignedIn } from '../domain/ports.ts';
import type { BetterAuth } from './better-auth.ts';
import type { SignInDoor } from './door.ts';

type Options = { readonly door: SignInDoor; readonly auth: BetterAuth };
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export class Sessions implements SessionStore {
  readonly #options: Options;

  constructor(options: Options) {
    this.#options = options;
  }

  async who(headers: Headers, { mayRenew }: { mayRenew: boolean }): Promise<SignedIn | undefined> {
    const { door, auth } = this.#options;
    const found = await door.together(() =>
      auth.api.getSession({ headers, query: { disableRefresh: !mayRenew }, returnHeaders: true }),
    );
    if (!found.response) return undefined;
    const { id, name, email, image } = found.response.user;
    const cookies = found.headers.getSetCookie();
    return { id: id as UserId, name, email, ...(image ? { imageUrl: image } : {}), cookies };
  }

  async end(user: UserId, which: DeviceId | 'all'): Promise<void> {
    if (which !== 'all' && !UUID.test(which)) return;
    await this.#options.door.run((tx) =>
      tx.raw('DELETE FROM auth_sessions WHERE user_id = $1 AND ($2::uuid IS NULL OR id = $2)', [
        ...[user, which === 'all' ? null : which],
      ]),
    );
  }
}
