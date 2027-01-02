// Signing in to another app: it begins here, and the other app sends the person back here.
// The state is tied to the browser that began it, by a cookie, and to the person, by what's in the cookie.
import { type Caller, type ConnectionId, canonicalize } from '@app/protocol';
import { getCookie } from 'hono/cookie';
import { z } from 'zod';
import type { Asked, Entrance, Rules, Visit } from '../middleware/entrance.ts';
import type { Journal } from '../middleware/journal.ts';
import { keptOnce, sha256 } from '../middleware/kept.ts';
import type { ApiNeeds } from '../middleware/needs.ts';
import type { KeptAnswer, Once } from '../middleware/once.ts';
import { type Answer, no, ok, type Refusal } from '../middleware/refusals.ts';

const PROVIDER = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const LASTS_SECONDS = 10 * 60;
/** Where a person lands when it came to nothing. `error` is a code of errors.ts. */
const OUR_PAGE = '/connections';

export const startBody = z.strictObject({
  again: z
    .string()
    .regex(/^[\w-]{1,64}$/)
    .optional(),
});
type StartBody = z.infer<typeof startBody>;
const START: Rules<StartBody> = {
  may: { right: 'connect_own', on: 'workspace' },
  limit: 'changes',
  byHand: true,
  takes: startBody,
};
/** What's kept for a copy of the same press. The state is worth nothing without the cookie and the session. */
const keptStart = z.object({ url: z.string(), state: z.string() });

export class ConnectionDoor {
  readonly #needs: ApiNeeds;
  readonly #entrance: Entrance;
  readonly #once: Once;
  readonly #journal: Journal;
  readonly #origin: string;

  constructor(needs: ApiNeeds, { entrance, once, journal }: { entrance: Entrance; once: Once; journal: Journal }) {
    this.#needs = needs;
    this.#entrance = entrance;
    this.#once = once;
    this.#journal = journal;
    this.#origin = new URL(needs.origin).origin;
  }

  async start(visit: Visit): Promise<Answer<Response>> {
    const provider = visit.c.req.param('provider') ?? '';
    if (!PROVIDER.test(provider)) return no('NOT_FOUND', 'no such app');
    const asked = await this.#entrance.enter(visit, START);
    if (!asked.ok) return asked;
    const { caller, key, body } = asked.value;
    const content = [provider, body.again ?? ''];
    const begun = await keptOnce(this.#once, visit, { caller, key, content }, () => this.#begin(provider, asked.value));
    if (!begun.ok) return begun;
    const { url, state } = keptStart.parse(begun.value.body);
    const cookie = this.#cookie(state, proofOf(state, provider, caller), LASTS_SECONDS);
    return ok(Response.json({ url }, { headers: { 'set-cookie': cookie } }));
  }

  async #begin(provider: string, { caller, body }: Asked<StartBody>): Promise<Answer<KeptAnswer>> {
    const again = body.again && { again: body.again as ConnectionId };
    const who = { ws: caller.workspaceId, userId: caller.onBehalfOf };
    const begun = await this.#needs.vault.begin({ ...who, provider, ...again });
    return begun.ok ? ok({ status: 200, body: { url: begun.value.url, state: begun.value.state } }) : begun;
  }

  /** A browser comes here by itself, so it always gets a page of ours, and a code when it came to nothing. */
  async back(visit: Visit): Promise<Response> {
    const state = onlyOne(visit, 'state');
    try {
      const done = await this.#finish(visit, state);
      if (!done.ok) this.#journal.refused(visit.trail, done.error);
      return this.#sendTo(done.ok ? this.#ours(done.value) : this.#sorry(done.error.code), state);
    } catch (why) {
      this.#journal.broke(visit.trail, why);
      return this.#sendTo(this.#sorry('INTERNAL'), state);
    }
  }

  async #finish(visit: Visit, state: string): Promise<Answer<string>> {
    const code = onlyOne(visit, 'code');
    visit.trail.sent = [state, code];
    const provider = visit.c.req.param('provider') ?? '';
    const caller = await this.#needs.sessions.caller(visit.c.req.raw);
    if (!caller.ok) return caller;
    visit.trail.traceId = caller.value.traceId;
    const proof = state && getCookie(visit.c, this.#nameOf(state));
    if (!proof || proof !== proofOf(state, provider, caller.value)) {
      return no('EXPIRED', 'this browser and this person did not begin it, or it is over');
    }
    if (!code) return no('NOT_ALLOWED', 'the other app sent no code: the person said no there');
    const finished = await this.#needs.vault.finish({ provider, state, code });
    return finished.ok ? ok(finished.value.back) : finished;
  }

  /** Only the path of it is taken, and only when it's an address of ours. */
  #ours(back: string): string {
    const to = URL.parse(back, this.#origin);
    return to?.origin === this.#origin ? `${to.pathname}${to.search}${to.hash}` : OUR_PAGE;
  }
  #sorry(code: Refusal['code']): string {
    return `${OUR_PAGE}?error=${code}`;
  }

  #sendTo(path: string, state: string): Response {
    const headers = new Headers({ location: `${this.#origin}${path}` });
    if (state) headers.set('set-cookie', this.#cookie(state, '', 0));
    return new Response(null, { status: 302, headers });
  }

  /** One for each sign-in that was begun, so two at the same time don't meet. */
  #nameOf(state: string): string {
    return `${this.#isSafe() ? '__Host-' : ''}sign_in_to_app_${sha256(state).slice(0, 16)}`;
  }
  /** 'Lax', because the person comes from another site, and a stricter cookie would stay behind. */
  #cookie(state: string, value: string, seconds: number): string {
    const rules = `Path=/; Max-Age=${seconds}; HttpOnly; SameSite=Lax${this.#isSafe() ? '; Secure' : ''}`;
    return `${this.#nameOf(state)}=${value}; ${rules}`;
  }
  #isSafe(): boolean {
    return this.#origin.startsWith('https:');
  }
}

/** Nobody can make one for another person, another app or another state. */
const proofOf = (state: string, provider: string, { onBehalfOf }: Caller): string =>
  sha256(canonicalize([state, provider, onBehalfOf]));

/** Twice the same name in an address is someone trying something. */
const onlyOne = ({ c }: Visit, name: string): string => {
  const all = c.req.queries(name) ?? [];
  return all.length === 1 ? (all[0] ?? '') : '';
};
