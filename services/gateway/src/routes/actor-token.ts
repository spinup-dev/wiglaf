// POST /workspaces/:ws/actor-token   15 minutes for the actors that are named, and for nobody else's.
import type { ActorKey, ActorToken, Caller } from '@app/protocol';
import { z } from 'zod';
import { isInWorkspace, keyFrom } from '../middleware/actor-keys.ts';
import { agentKey, type Entrance, type Visit } from '../middleware/entrance.ts';
import numbers from '../middleware/limits.json' with { type: 'json' };
import type { ApiNeeds } from '../middleware/needs.ts';
import { type Answer, badInput, no, ok } from '../middleware/refusals.ts';

const LASTS_SECONDS = 15 * 60;
/** One socket for each actor, so more names than sockets help nobody. */
export const tokenBody = z.strictObject({ actors: z.array(z.string()).max(numbers.atOnce.sockets) });
/** Only by hand: a token doesn't say that it came from an API key, and on the socket it could say yes to a card. */
const RULES = { limit: 'reads', byHand: true, takes: tokenBody } as const;

export class TokenDoor {
  readonly #needs: ApiNeeds;
  readonly #entrance: Entrance;

  constructor(needs: ApiNeeds, entrance: Entrance) {
    this.#needs = needs;
    this.#entrance = entrance;
  }

  async run(visit: Visit): Promise<Answer<Response>> {
    const asked = await this.#entrance.enter(visit, RULES);
    if (!asked.ok) return asked;
    const { caller, body } = asked.value;
    const actors = body.actors.length ? await this.#named(caller, new Set(body.actors)) : await this.#own(caller);
    return actors.ok ? ok(await this.#signed(caller, actors.value)) : actors;
  }

  async #own(caller: Caller): Promise<Answer<string[]>> {
    const agent = await this.#needs.ownAgent(caller);
    return agent.ok ? this.#named(caller, new Set([agentKey(caller, agent.value).join('/')])) : agent;
  }

  async #named(caller: Caller, names: ReadonlySet<string>): Promise<Answer<string[]>> {
    const keys = [...names].map((name) => keyFrom(name.split('/')));
    for (const key of keys) {
      if (!key) return badInput('a name that is no actor');
      const may = await this.#mayOpen(caller, key);
      if (!may.ok) return may;
    }
    return ok([...names]);
  }

  async #mayOpen(caller: Caller, key: ActorKey): Promise<Answer<void>> {
    if (!isInWorkspace(key, caller)) return no('NOT_FOUND', 'an actor of another workspace');
    return this.#needs.access.require(caller, 'use', key);
  }

  async #signed(caller: Caller, actors: string[]): Promise<Response> {
    const iat = Math.floor(this.#needs.clock.now() / 1000);
    const exp = iat + LASTS_SECONDS;
    const { onBehalfOf: sub, workspaceId: ws, role } = caller;
    const jti = this.#needs.ids.next() as ActorToken['jti'];
    const token = await this.#needs.signToken({ sub, ws, role, actors, iat, exp, jti });
    return Response.json({ token, exp: exp * 1000, actors });
  }
}
