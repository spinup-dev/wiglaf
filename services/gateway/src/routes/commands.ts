// POST /workspaces/:ws/commands/:id   the one door for everything a person presses or reads.
// It never runs an act: it asks the actor, and what needs a yes comes back as a card.
import { type ActorKey, type Caller, COMMANDS, type CommandAnswer, type CommandId, schemas } from '@app/protocol';
import { z } from 'zod';
import { actorKey, isInWorkspace, keyFrom } from '../middleware/actor-keys.ts';
import { agentKey, type Entrance, type Visit } from '../middleware/entrance.ts';
import type { Counted } from '../middleware/index.ts';
import type { ApiNeeds } from '../middleware/needs.ts';
import { type Answer, badInput, no, ok } from '../middleware/refusals.ts';

/** API-5: a page of results is at most this long. */
const LONGEST_PAGE = 100;
type Entry = ReturnType<ApiNeeds['bus']['list']>[number];

const commandBody = z
  .strictObject({ actorKey: actorKey.optional(), input: z.unknown() })
  .refine((body) => Object.hasOwn(body, 'input'));
type Body = z.infer<typeof commandBody>;

const isInContracts = (id: string): id is CommandId => Object.hasOwn(COMMANDS, id);
const givesPages = (id: CommandId): boolean => {
  const { input } = schemas.server.commands[id];
  return input instanceof z.ZodObject && 'cursor' in input.shape && 'limit' in input.shape;
};
/** Without a limit it's a whole page. One that's too long is refused, so nobody takes a shorter page for the last one. */
const paged = (input: object): Answer<unknown> => {
  const limit: unknown = Reflect.get(input, 'limit') ?? LONGEST_PAGE;
  const fits = Number.isInteger(limit) && Number(limit) >= 1 && Number(limit) <= LONGEST_PAGE;
  return fits ? ok({ ...input, limit }) : badInput(`a page has 1 to ${LONGEST_PAGE} rows`);
};
/** A plugin's command isn't in the contracts. Its own schema is where it runs, and the actor checks it there. */
const inputOf = (id: string, input: unknown): Answer<unknown> => {
  if (!isInContracts(id)) return ok(input);
  const fits = schemas.server.commands[id].input.safeParse(input);
  if (!fits.success) return badInput('the input does not fit its schema');
  return givesPages(id) ? paged(fits.data as object) : ok(fits.data);
};

const answerOf = (answer: CommandAnswer): Answer<Response> => {
  switch (answer.kind) {
    case 'done':
      return ok(Response.json({ output: answer.output }));
    case 'waiting':
      return ok(Response.json({ approvalId: answer.approvalId }, { status: 202 }));
    case 'failed':
      return { ok: false, error: { ...answer.error, detail: 'the actor said no' } };
  }
};

export class CommandDoor {
  readonly #needs: ApiNeeds;
  readonly #entrance: Entrance;

  constructor(needs: ApiNeeds, entrance: Entrance) {
    this.#needs = needs;
    this.#entrance = entrance;
  }

  async run(visit: Visit): Promise<Answer<Response>> {
    const caller = await this.#entrance.caller(visit);
    if (!caller.ok) return caller;
    const entry = this.#find(visit.c.req.param('id') ?? '', caller.value);
    if (!entry.ok) return entry;
    const limit: Counted = entry.value.risk === 'read' ? 'reads' : 'changes';
    const key = this.#entrance.key(visit, limit);
    if (!key.ok) return key;
    const act = await this.#actOf(visit, caller.value, entry.value);
    if (!act.ok) return act;
    const counted = await this.#entrance.count(visit, limit, { caller: caller.value, key: key.value });
    if (!counted.ok) return counted;
    const { to, input } = act.value;
    return answerOf(await this.#needs.actors.run(to, caller.value, entry.value.id, input, key.value));
  }

  #find(id: string, caller: Caller): Answer<Entry> {
    const entry = this.#needs.bus.list().find((one) => one.id === id);
    if (!entry) return no('NOT_FOUND', 'no such command');
    return entry.usedBy === 'agent' && caller.by.kind === 'person'
      ? no('NOT_ALLOWED', `${entry.id} is only for a turn or a helper`)
      : ok(entry);
  }

  async #actOf(visit: Visit, caller: Caller, entry: Entry): Promise<Answer<{ to: ActorKey; input: unknown }>> {
    const body = await this.#entrance.body(visit, commandBody);
    if (!body.ok) return body;
    const to = await this.#actorFor(caller, body.value);
    if (!to.ok) return to;
    const may = await this.#needs.access.require(caller, entry.right, to.value);
    if (!may.ok) return may;
    const input = inputOf(entry.id, body.value.input);
    return input.ok ? ok({ to: to.value, input: input.value }) : input;
  }

  async #actorFor(caller: Caller, body: Body): Promise<Answer<ActorKey>> {
    if (!body.actorKey) {
      const own = await this.#needs.ownAgent(caller);
      return own.ok ? ok(agentKey(caller, own.value)) : own;
    }
    const key = keyFrom(body.actorKey);
    return key && isInWorkspace(key, caller) ? ok(key) : no('NOT_FOUND', 'an actor of another workspace');
  }
}
