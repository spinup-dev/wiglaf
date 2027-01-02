import {
  type Access,
  type AppError,
  type ApprovalId,
  type ApprovalStatus,
  argsHash,
  type Caller,
  type ClientCommand,
  COMMANDS,
  type CommandAnswer,
  type CommandId,
  type Result,
  schemas,
} from '../../protocol/src/index.ts';
import { fakeAccess } from './access.ts';
import { type Card, decideCard } from './cards.ts';
import { fail, MINUTE, nowOf, ok, type Timed } from './core.ts';
import { Once } from './once.ts';

export interface CommandOptions extends Timed {
  /** Who may do what. In fakeDoors() it's the `access` of the same bag, so someone who was shut out can't run a command either. */
  access?: Access;
}
type Act = { caller: Caller; id: CommandId; input: unknown; key: string };
type Deciding = Extract<ClientCommand, { type: 'decide_approval' }>;

const WEEK = 7 * 24 * 60 * MINUTE;
const VERSION = '1';
const isCommand = (id: string): id is CommandId => Object.hasOwn(COMMANDS, id);
export const failedOf = ({ detail: _, ...error }: AppError): CommandAnswer<never> => ({ kind: 'failed', error });
const whoOf = ({ workspaceId, onBehalfOf }: Caller): string => `${workspaceId}\0${onBehalfOf}`;
const refused = (result: Result<unknown>): CommandAnswer<never> | null => (result.ok ? null : failedOf(result.error));

/** Every command of commands.ts, with the checks of the real bus around it. What one does isn't here: it gives back what it was asked. */
export class CommandDoor {
  readonly #once = new Once<CommandAnswer>();
  readonly #decided = new Once<Result<{ status: ApprovalStatus }>>();
  readonly #cards = new Map<string, Card & { of: string }>();
  readonly #access: Access;
  readonly #now: () => number;

  constructor(options: CommandOptions = {}) {
    this.#access = options.access ?? fakeAccess();
    this.#now = nowOf(options);
  }

  /** Looks it up, then the input, the right and the gate, in the order of CommandBus in services.ts. */
  async run(caller: Caller, id: string, given: unknown, key: string): Promise<CommandAnswer> {
    if (!isCommand(id)) return failedOf({ code: 'NOT_FOUND', detail: id });
    const input = schemas.server.commands[id].input.safeParse(given);
    if (!input.success) return failedOf({ code: 'BAD_INPUT', detail: input.error.message });
    const { right, usedBy } = COMMANDS[id];
    const no = refused(await this.#access.require(caller, right));
    if (no) return no;
    if (usedBy !== 'both' && usedBy !== caller.by.kind) return failedOf({ code: 'NOT_ALLOWED', detail: usedBy });
    if (id === 'tools.invoke') {
      // Only the carrier. The tool that it names is checked, with its own risk.
      const { name, args } = input.data as { name: string; args: unknown };
      return this.run(caller, name, args, key);
    }
    return this.#act({ caller, id, input: input.data, key });
  }

  #act({ caller, id, input, key }: Act): CommandAnswer {
    const who = whoOf(caller);
    const hash = argsHash(id, VERSION, input);
    const card = this.#cardOf(who, key);
    if (card) {
      if (card.argsHash !== hash) return failedOf({ code: 'APPROVAL_ARGS_MISMATCH', detail: id });
      if (card.status === 'pending') return { kind: 'waiting', approvalId: key as ApprovalId };
      if (card.status !== 'approved') return failedOf({ code: 'APPROVAL_ALREADY_DECIDED', detail: card.status });
    }
    const asks = COMMANDS[id].risk === 'consequential' && !card;
    const done = this.#once.run(`${who}\0${key}`, [id, input], () =>
      asks ? this.#ask(who, hash) : { kind: 'done', output: { commandId: id, input: structuredClone(input) } },
    );
    return done.ok ? done.value : failedOf(done.error);
  }

  /** Someone else's card isn't there for them, so its id is a key like any other. */
  #cardOf(who: string, id: string): (Card & { of: string }) | undefined {
    const card = this.#cards.get(id);
    return card?.of === who ? card : undefined;
  }

  #ask(of: string, hash: string): CommandAnswer {
    const approvalId = `approval-${this.#cards.size + 1}` as ApprovalId;
    this.#cards.set(approvalId, { of, argsHash: hash, status: 'pending', expiresAt: this.#now() + WEEK });
    return { kind: 'waiting', approvalId };
  }

  /** A yes lets the act run once, under the card's id as its key. An agent never approves, and nobody sees another's card. */
  async decide(caller: Caller, command: Deciding): Promise<Result<unknown>> {
    const may = await this.#access.require(caller, 'approve_own');
    if (!may.ok) return may;
    if (caller.by.kind === 'agent') return fail('NOT_ALLOWED', 'an agent never approves');
    const who = whoOf(caller);
    const said = this.#decided.run(`${who}\0${command.idempotencyKey}`, command, () => {
      const card = this.#cardOf(who, command.approvalId);
      const decided = decideCard(card, command, this.#now());
      if (decided.ok && card) this.#cards.set(command.approvalId, { ...card, status: decided.value });
      return decided.ok ? ok({ status: decided.value }) : decided;
    });
    return said.ok ? said.value : said;
  }
}
