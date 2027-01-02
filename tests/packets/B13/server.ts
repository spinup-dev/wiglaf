// The other side: the addresses of K03 that these pages use, as tests/packets/K03/ways.ts has them, and nothing behind them.
// It writes down all that it's asked. A test can have it refuse, or wait.
import type { InvitationLook } from '../../../packages/protocol/src/index.ts';

export const LINK = '/api/auth/sign-in/magic-link';
export const PROVIDER = '/api/auth/sign-in/social';
export const PASSKEY_START = '/api/auth/passkey/generate-authenticate-options';
export const PASSKEY_END = '/api/auth/passkey/verify-authentication';
export const INVITATIONS = '/api/v1/invitations/';
/** Made of words, so nobody and no scanner takes it for a real one. A page carries it as it is: signs, capital and all. */
export const TOKEN = 'join-harbour-weddings_as-Tara';
export const INVITATION = `${INVITATIONS}${TOKEN}`;

/** Not Lantern Events. A page that shows the words of the mockup whatever it's told is found out. */
export const LOOK: InvitationLook = {
  id: 'invitation-7' as InvitationLook['id'],
  workspace: 'Harbour Weddings',
  invitedBy: 'Ishaan Verma',
  role: 'member',
  channel: 'june-menu',
  email: 'tara@harbour.example',
};

export type Asked = { method: string; path: string; headers: Record<string, string>; body: Record<string, unknown> };
export type Answer = { status: number; body: unknown } | 'line down';
const ok = (body: unknown): Answer => ({ status: 200, body });
export const refused = (status: number, code: string, more: object = {}): Answer => ({
  status,
  body: { error: { code, ...more } },
});
const EXPIRED = refused(410, 'EXPIRED');

export class Server {
  readonly asked: Asked[] = [];
  /** undefined: it was used, it ran out, or it was never there. Nobody is told which. */
  invitation: InvitationLook | undefined = LOOK;
  isIn = false;
  readonly #instead = new Map<string, Answer>();
  #until: Promise<void> = Promise.resolve();

  /** The next time it's asked for this, and only then. */
  refuseOnce(path: string, answer: Answer): void {
    this.#instead.set(path, answer);
  }
  /** Nobody gets an answer until the function that comes back is called. */
  hold(): () => void {
    let go = (): void => undefined;
    this.#until = new Promise((done) => {
      go = done;
    });
    return go;
  }
  to(path: string): Asked[] {
    return this.asked.filter((one) => one.path === path);
  }
  /** What may make or change something. */
  sent(): Asked[] {
    return this.asked.filter(({ method }) => method !== 'GET');
  }

  async answer(asked: Asked): Promise<Answer> {
    this.asked.push(asked);
    await this.#until;
    const instead = this.#instead.get(asked.path);
    this.#instead.delete(asked.path);
    return instead ?? this.#usual(asked);
  }
  #usual(asked: Asked): Answer {
    const { method, path, body } = asked;
    if (path.startsWith(INVITATIONS)) return this.#invitation(asked);
    switch (`${method} ${path}`) {
      case `POST ${LINK}`:
        return /^[^\s@]+@[^\s@]+\.\w+$/.test(String(body.email)) ? ok({ status: true }) : refused(400, 'BAD_INPUT');
      case `POST ${PROVIDER}`:
        return ok({ url: `https://${body.provider}.example/choose?state=s1`, redirect: true });
      case `GET ${PASSKEY_START}`:
        return ok({
          challenge: Buffer.from('a challenge of B13').toString('base64url'),
          rpId: 'wiglaf.example',
          allowCredentials: [],
          timeout: 60_000,
        });
      case `POST ${PASSKEY_END}`:
        if (!body.response) return refused(400, 'BAD_INPUT');
        this.isIn = true;
        return ok({ session: { id: 'session-1' }, user: { id: 'user-1' } });
      case 'GET /api/auth/get-session':
        return ok(null);
      default:
        return path === '/api/v1/me' ? refused(401, 'NOT_SIGNED_IN') : refused(404, 'NOT_FOUND');
    }
  }
  #invitation({ method, path, headers, body }: Asked): Answer {
    if (path !== INVITATION || !this.invitation) return EXPIRED;
    if (method === 'GET') return ok(this.invitation);
    if (!headers['idempotency-key']) return refused(400, 'BAD_INPUT');
    if (body.answer === 'accept' && !this.isIn) return refused(401, 'NOT_SIGNED_IN');
    if (body.answer !== 'accept' && body.answer !== 'decline') return refused(400, 'BAD_INPUT');
    this.invitation = undefined;
    return ok({});
  }
}
