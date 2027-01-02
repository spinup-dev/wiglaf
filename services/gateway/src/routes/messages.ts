// What a person tells an agent: a message, stop, what really happened, and their yes, no or edit on a card.
// Each body is its ClientCommand of wire.ts without what the address and the headers say.
import { type ClientCommand, schemas } from '@app/protocol';
import { z } from 'zod';
import { agentKey, type Entrance, type Rules, type Visit } from '../middleware/entrance.ts';
import type { ApiNeeds } from '../middleware/needs.ts';
import { type Answer, ok } from '../middleware/refusals.ts';

type Body = Record<string, unknown>;
type Told = 'send_turn' | 'abort_turn' | 'reconcile' | 'decide_approval' | 'revise_approval';
interface Telling {
  /** What the address names. */
  readonly of?: 'turnId' | 'approvalId';
  readonly status: 200 | 201 | 202;
  readonly rules: Rules<Body> & { readonly takes: z.ZodType<Body> };
}

const SAID_ELSEWHERE = new Set(['type', 'idempotencyKey', 'turnId', 'approvalId']);
const isOf = (type: Told, option: unknown): option is z.ZodObject =>
  option instanceof z.ZodObject && z.safeParse(option.shape.type, type).success;
/** Taken from the message itself, so the two can't differ. Each field that isn't optional has to be there, also one that may hold anything. */
const bodyOf = (type: Told): z.ZodType<Body> => {
  const all = schemas.server.ClientCommand;
  const message = all instanceof z.ZodUnion ? all.options.find((option) => isOf(type, option)) : undefined;
  if (!isOf(type, message)) throw new Error(`wire.ts has no ${type}`);
  const fields = Object.entries(message.shape).filter(([name]) => !SAID_ELSEWHERE.has(name));
  const needed = fields.filter(([, field]) => !(field instanceof z.ZodOptional)).map(([name]) => name);
  return z.strictObject(Object.fromEntries(fields)).refine((body) => needed.every((name) => Object.hasOwn(body, name)));
};

const USE = { right: 'use', on: 'agent' } as const;
const APPROVE = { right: 'approve_own', on: 'agent' } as const;
export const TELLINGS: Readonly<Record<Told, Telling>> = {
  send_turn: { status: 202, rules: { may: USE, limit: 'messages', takes: bodyOf('send_turn') } },
  abort_turn: { of: 'turnId', status: 200, rules: { may: USE, limit: 'changes', takes: bodyOf('abort_turn') } },
  // "It did not happen" can set the act going again, so it takes the right of a yes.
  reconcile: { of: 'turnId', status: 200, rules: { may: APPROVE, limit: 'changes', takes: bodyOf('reconcile') } },
  decide_approval: {
    of: 'approvalId',
    status: 200,
    rules: { may: APPROVE, limit: 'changes', byHand: true, takes: bodyOf('decide_approval') },
  },
  revise_approval: {
    of: 'approvalId',
    status: 201,
    rules: { may: APPROVE, limit: 'changes', takes: bodyOf('revise_approval') },
  },
};

export class MessageDoor {
  readonly #needs: ApiNeeds;
  readonly #entrance: Entrance;

  constructor(needs: ApiNeeds, entrance: Entrance) {
    this.#needs = needs;
    this.#entrance = entrance;
  }

  async tell(visit: Visit, type: Told): Promise<Answer<Response>> {
    const { of, status, rules } = TELLINGS[type];
    const id = of ? this.#entrance.id(visit) : ok('');
    if (!id.ok) return id;
    const asked = await this.#entrance.enter(visit, rules);
    if (!asked.ok) return asked;
    const { caller, agent, key, body } = asked.value;
    const about = of && { [of]: id.value };
    // The body has just been checked against this very message, without the fields that stand here.
    const command = { ...body, ...about, type, idempotencyKey: key } as unknown as ClientCommand;
    const answer = await this.#needs.actors.send(agentKey(caller, agent), caller, command);
    return answer.ok ? ok(Response.json(answer.value ?? {}, { status })) : answer;
  }

  /** GET .../approvals/:id   the whole card, fresh. The actor reads it with a command of its own. */
  async card(visit: Visit): Promise<Answer<Response>> {
    const id = this.#entrance.id(visit);
    if (!id.ok) return id;
    const asked = await this.#entrance.enter(visit, { may: USE, limit: 'reads' });
    if (!asked.ok) return asked;
    const { caller, agent, key } = asked.value;
    const input = { approvalId: id.value };
    const card = await this.#needs.actors.run(agentKey(caller, agent), caller, 'approvals.get', input, key);
    if (card.kind === 'done') return ok(Response.json(card.output));
    const error = card.kind === 'failed' ? card.error : ({ code: 'INTERNAL' } as const);
    return { ok: false, error: { ...error, detail: 'the actor gave no card' } };
  }
}
