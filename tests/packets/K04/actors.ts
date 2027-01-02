// The fake behind the actor's door. It keeps the promises of services.ts and wire.ts: it checks each message, does what has a key once,
// puts a card in place of a consequential act, and takes a yes once. It doesn't ask who may reach whom: that's the route's work, and it shows here.
import {
  type ActorKey,
  type Approval,
  type ApprovalId,
  type ApprovalStatus,
  argsHash,
  type Caller,
  type ClientCommand,
  type CommandAnswer,
  canonicalize,
  type Doors,
  type ErrorCode,
  type Result,
  schemas,
  type TurnId,
} from '../../../packages/protocol/src/index.ts';
import { accessOf, fail, NOW, ok } from './people.ts';
import type { Entry } from './registry.ts';
import { chanceFrom, outputFor } from './samples.ts';

export interface Reached {
  to: ActorKey;
  caller: Caller;
  command: string;
  input: unknown;
  key: string | undefined;
}
/** What the tests look at afterwards. */
export interface Happened {
  /** Every call that came to an actor, whatever became of it. */
  reached: Reached[];
  /** What was really done. */
  acts: { command: string; input: unknown }[];
  turns: { id: TurnId; to: ActorKey; text: string }[];
  cards: Approval[];
}
type Body<T extends ClientCommand['type']> = Extract<ClientCommand, { type: T }>;
const DAY = 86_400_000;

/** Lets everyone else go first, so that copies overlap. */
const gap = (): Promise<void> => new Promise((done) => setImmediate(done));

/** `done_commands`: the same key with the same content gives the kept answer, with other content KEY_REUSED. What failed isn't kept. */
class DoneCommands {
  private readonly rows = new Map<string, { content: string; answer: Promise<unknown> }>();

  async once<T>(row: { to: ActorKey; key: string; content: unknown }, work: () => Promise<Result<T>>) {
    const place = `${row.to.join('/')} ${row.key}`;
    const content = canonicalize(row.content);
    const found = this.rows.get(place);
    if (found && found.content !== content) return fail<T>('KEY_REUSED');
    if (found) return found.answer as Promise<Result<T>>;
    const answer = work();
    this.rows.set(place, { content, answer });
    const made = await answer;
    if (!made.ok) this.rows.delete(place);
    return made;
  }
}

const waiting = (made: Approval): Approval => {
  const { replaces: _, replacedBy: __, decidedBy: ___, decidedAt: ____, decidedOn: _____, act: ______, ...rest } = made;
  return rest;
};
/** A card that waits: nobody has decided it, and none stands in its place. */
const card = (n: number, caller: Caller, act: { tool: string; args: unknown; version: string }): Approval => ({
  ...waiting(outputFor('approvals.get', chanceFrom(n)) as Approval),
  id: `01KX00000000000000000CARD${n}` as ApprovalId,
  askedBy: { kind: 'person', id: caller.onBehalfOf },
  tool: act.tool,
  toolVersion: act.version,
  args: act.args,
  argsHash: argsHash(act.tool, act.version, act.args),
  status: 'pending',
  expiresAt: NOW + 7 * DAY,
});

export class FakeActors implements Pick<Doors['actors'], 'run' | 'send'> {
  readonly happened: Happened = { reached: [], acts: [], turns: [], cards: [] };
  private readonly done = new DoneCommands();
  private readonly commands: readonly Entry[];
  private readonly now: () => number;

  constructor(commands: readonly Entry[], now: () => number) {
    this.commands = commands;
    this.now = now;
  }

  async run(...asked: Parameters<Doors['actors']['run']>): Promise<CommandAnswer> {
    const [to, caller, command, input, key] = asked;
    this.happened.reached.push({ to, caller, command, input, key });
    await gap();
    const entry = this.commands.find(({ id }) => id === command);
    const work = (): Promise<Result<CommandAnswer>> => this.answer(caller, command, input, to);
    const made =
      !entry || entry.risk === 'read'
        ? await work()
        : await this.done.once({ to, key, content: [command, input] }, work);
    if (made.ok) return made.value;
    const { detail: _, ...error } = made.error;
    return { kind: 'failed', error };
  }

  private async answer(caller: Caller, command: string, input: unknown, to: ActorKey): Promise<Result<CommandAnswer>> {
    const entry = this.commands.find(({ id }) => id === command);
    if (!entry) return command === 'approvals.get' ? this.look(input) : fail('NOT_FOUND');
    if (!entry.fits(input)) return fail('BAD_INPUT');
    const may = await accessOf().require(caller, entry.right, to);
    if (!may.ok) return may;
    if (entry.risk === 'consequential') {
      const made = this.put(caller, { tool: command, args: input, version: entry.version });
      return ok({ kind: 'waiting', approvalId: made.id });
    }
    const answered = entry.answer(input);
    if (!answered.ok) return answered;
    this.happened.acts.push({ command, input });
    return ok({ kind: 'done', output: answered.value });
  }

  private put(caller: Caller, act: { tool: string; args: unknown; version: string }): Approval {
    const made = card(this.happened.cards.length + 1, caller, act);
    this.happened.cards.push(made);
    return made;
  }

  private look(input: unknown): Result<CommandAnswer> {
    const found = this.happened.cards.find(({ id }) => id === (input as { approvalId?: string }).approvalId);
    return found ? ok({ kind: 'done', output: found }) : fail('NOT_FOUND');
  }

  async send(to: ActorKey, caller: Caller, command: ClientCommand): Promise<Result<unknown>> {
    const key = 'idempotencyKey' in command ? command.idempotencyKey : undefined;
    this.happened.reached.push({ to, caller, command: command.type, input: command, key });
    await gap();
    if (!schemas.server.ClientCommand.safeParse(command).success || !key) return fail('BAD_INPUT');
    return this.done.once({ to, key, content: command }, async () => this.take(to, caller, command));
  }

  private take(to: ActorKey, caller: Caller, command: ClientCommand): Result<unknown> {
    if (command.type === 'send_turn') {
      const turn = { id: `01KX00000000000000000TURN${this.happened.turns.length}` as TurnId, to, text: command.text };
      this.happened.turns.push(turn);
      return ok({ turnId: turn.id });
    }
    if (command.type === 'abort_turn' || command.type === 'reconcile') return this.touch(command.turnId, command);
    if (command.type === 'decide_approval') return this.decide(command);
    if (command.type === 'revise_approval') return this.revise(caller, command);
    return fail('BAD_INPUT');
  }

  private touch(turn: TurnId, command: ClientCommand): Result<unknown> {
    if (!this.happened.turns.some(({ id }) => id === turn)) return fail('NOT_FOUND');
    this.happened.acts.push({ command: command.type, input: command });
    return ok({ turnId: turn });
  }

  private faultOf(found: Approval, hash: string): ErrorCode | undefined {
    if (found.replacedBy) return 'CONFLICT';
    if (found.status !== 'pending') return 'APPROVAL_ALREADY_DECIDED';
    if (found.expiresAt <= this.now()) return 'EXPIRED';
    return found.argsHash === hash ? undefined : 'APPROVAL_ARGS_MISMATCH';
  }

  /** A yes does what the card shows, once. */
  private decide({ approvalId, decision, argsHash: hash }: Body<'decide_approval'>): Result<unknown> {
    const found = this.happened.cards.find(({ id }) => id === approvalId);
    if (!found) return fail('NOT_FOUND');
    const code = this.faultOf(found, hash);
    if (code) {
      const error = { code, detail: 'a detail for the log', ...(found.replacedBy && { replacedBy: found.replacedBy }) };
      return { ok: false, error };
    }
    const status: ApprovalStatus = decision === 'approve' ? 'approved' : 'denied';
    this.replace({ ...found, status });
    if (status === 'approved') this.happened.acts.push({ command: found.tool, input: found.args });
    return ok({ status });
  }

  private revise(caller: Caller, { approvalId, args }: Body<'revise_approval'>): Result<unknown> {
    const old = this.happened.cards.find(({ id }) => id === approvalId);
    if (!old) return fail('NOT_FOUND');
    const made = this.put(caller, { tool: old.tool, args, version: old.toolVersion });
    this.replace({ ...old, status: 'invalidated', replacedBy: made.id });
    return ok({ approvalId: made.id });
  }

  private replace(row: Approval): void {
    const at = this.happened.cards.findIndex(({ id }) => id === row.id);
    this.happened.cards[at] = row;
  }
}
