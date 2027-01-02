// What every request passes before its work begins: who it is, its key, its right, its body, its limit. Any of them may stop it.
import type { ActorKey, AgentId, Caller, Right, WorkspaceId } from '@app/protocol';
import type { Context } from 'hono';
import type { ZodType } from 'zod';
import { readJson } from './bodies.ts';
import type { Counted } from './index.ts';
import type { Trail } from './journal.ts';
import type { ApiNeeds } from './needs.ts';
import type { Presses } from './presses.ts';
import { type Answer, badInput, no, ok } from './refusals.ts';

/** Every id of ours fits. What doesn't is as good as not there, and never gets to a database. */
const ID = /^[\w-]{1,64}$/;
const KEY = /^[\x20-\x7e]{1,200}$/;
const BY_HAND: readonly Caller['via'][] = ['web', 'phone', 'desktop'];

const isByHand = ({ by, via }: Caller): boolean => by.kind === 'person' && BY_HAND.includes(via);

/** One request on its way in. */
export interface Visit {
  readonly c: Context;
  readonly trail: Trail;
  /** Takes back that this press was counted, for when nothing comes of it. */
  uncount?: () => void;
}
export interface Rules<B> {
  /** The right it takes, on the agent in the address or only in the workspace. Left out: the work asks by itself, for each thing it touches. */
  readonly may?: { readonly right: Right; readonly on: 'agent' | 'workspace' };
  /** What it counts as. 'reads' takes no key, and everything else does. */
  readonly limit: Counted;
  /** Only for a person who is signed in, never for an API key. */
  readonly byHand?: true;
  /** The JSON that goes in. Without it the work reads the body itself, or there is none. */
  readonly takes?: ZodType<B>;
}
export interface Asked<B> {
  readonly caller: Caller;
  /** What the person's device made for this press. A look gets a new one each time, so it's always fresh. */
  readonly key: string;
  readonly agent: AgentId;
  readonly body: B;
}

export const agentKey = (caller: Caller, agent: AgentId): ActorKey => ['agent', caller.workspaceId, agent];

export class Entrance {
  readonly #needs: ApiNeeds;
  readonly #presses: Presses;

  constructor(needs: ApiNeeds, presses: Presses) {
    this.#needs = needs;
    this.#presses = presses;
  }

  async enter<B = undefined>(visit: Visit, rules: Rules<B>): Promise<Answer<Asked<B>>> {
    const caller = await this.caller(visit);
    if (!caller.ok) return caller;
    const allowed = await this.#allow(visit, caller.value, rules);
    if (!allowed.ok) return allowed;
    const key = this.key(visit, rules.limit);
    if (!key.ok) return key;
    const body = rules.takes ? await this.body(visit, rules.takes) : ok(undefined as B);
    if (!body.ok) return body;
    const counted = await this.count(visit, rules.limit, { caller: caller.value, key: key.value });
    if (!counted.ok) return counted;
    return ok({ caller: caller.value, key: key.value, agent: allowed.value, body: body.value });
  }

  async caller(visit: Visit): Promise<Answer<Caller>> {
    const ws = this.id(visit, 'ws');
    if (!ws.ok) return ws;
    const caller = await this.#needs.sessions.caller(visit.c.req.raw, ws.value as WorkspaceId);
    if (caller.ok) visit.trail.traceId = caller.value.traceId;
    return caller;
  }

  async #allow<B>(visit: Visit, caller: Caller, rules: Rules<B>): Promise<Answer<AgentId>> {
    const agent = rules.may?.on === 'agent' ? this.id(visit, 'a') : ok('');
    if (!agent.ok) return agent;
    if (rules.may) {
      const on = rules.may.on === 'agent' ? agentKey(caller, agent.value as AgentId) : undefined;
      const may = await this.#needs.access.require(caller, rules.may.right, on);
      if (!may.ok) return may;
    }
    return rules.byHand && !isByHand(caller) ? no('NOT_ALLOWED', `not from ${caller.via}`) : ok(agent.value as AgentId);
  }

  key({ c }: Visit, limit: Counted): Answer<string> {
    if (limit === 'reads') return ok(this.#needs.ids.next());
    const key = c.req.header('idempotency-key') ?? '';
    return KEY.test(key) ? ok(key) : badInput('a change without a right Idempotency-Key');
  }

  async body<B>({ c, trail }: Visit, schema: ZodType<B>): Promise<Answer<B>> {
    const sent = await readJson(c.req.raw);
    if (!sent.ok) return sent;
    trail.sent = sent.value;
    const fits = schema.safeParse(sent.value);
    return fits.success ? ok(fits.data) : badInput('the body does not fit its schema');
  }

  /** With its key a press and its copies count once. When nothing comes of it, the next try with that key is a new one. */
  async count(
    visit: Visit,
    limit: Counted,
    { caller, key }: Pick<Asked<unknown>, 'caller' | 'key'>,
  ): Promise<Answer<void>> {
    if (limit === 'reads') return this.#presses.look(caller);
    // The same letters at another address are no copy, or one key would be enough for everything.
    const press = `${visit.c.req.path} ${key}`;
    visit.uncount = () => this.#presses.forget(caller, press);
    return this.#presses.press(limit, caller, press);
  }

  /** An id in the address. */
  id({ c }: Visit, name = 'id'): Answer<string> {
    const id = c.req.param(name) ?? '';
    return ID.test(id) ? ok(id) : no('NOT_FOUND', `the ${name} in the address is no id`);
  }
}
