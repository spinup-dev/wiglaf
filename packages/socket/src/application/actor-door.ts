import {
  type ActorKey,
  type ActReceipt,
  type ActRequest,
  type AppError,
  type Caller,
  type ClientCommand,
  type CommandAnswer,
  type ErrorCode,
  type Result,
  type ServerEvent,
  schemas,
  type UserId,
} from '../../../protocol/src/index.ts';
import { closingOf } from '../domain/closing.ts';
import type { SocketDoor, SocketNeeds } from '../domain/door.ts';
import { failedOf, isForOneLine, withoutDetail } from '../domain/messages.ts';
import type { LiveActor } from '../domain/ports.ts';
import { nameOf } from '../domain/token.ts';
import { Line } from './line.ts';

const fail = (code: ErrorCode, detail: string): Result<never> => ({ ok: false, error: { code, detail } });
const notTaken = (to: ActorKey, what: string): Result<never> => fail('INTERNAL', `${nameOf(to)} takes no ${what}`);

/** Every open line of this program, and the way to its actors for everyone else. */
export class LiveDoor implements SocketDoor {
  readonly #needs: SocketNeeds;
  readonly #lines = new Map<string, Set<Line>>();

  constructor(needs: SocketNeeds) {
    this.#needs = needs;
  }

  // ---------------------------------------------------------------- lines
  open(...[to, caller, token, socket]: Parameters<SocketDoor['open']>): void {
    const name = nameOf(to);
    const lines = this.#lines.get(name) ?? new Set<Line>();
    const line = new Line(this.#needs, { to, caller, token, socket }, () => {
      lines.delete(line);
      if (!lines.size && this.#lines.get(name) === lines) this.#lines.delete(name);
    });
    // It's among the others before anybody is asked whether it may be there, so drop() finds it too.
    lines.add(line);
    this.#lines.set(name, lines);
    void line.open();
  }

  tell(actor: ActorKey, event: ServerEvent): void {
    const lines = this.#lines.get(nameOf(actor));
    if (!lines || isForOneLine(event)) return;
    const text = JSON.stringify(event);
    for (const line of lines) line.tell(event, text);
  }

  async drop(user: UserId, why: AppError): Promise<void> {
    const theirs = [...this.#lines.values()].flatMap((lines) => [...lines].filter((line) => line.isOf(user)));
    for (const line of theirs) line.end(closingOf(why));
  }

  // ---------------------------------------------------------------- one call
  async send(to: ActorKey, caller: Caller, command: ClientCommand): Promise<Result<unknown>> {
    if (!schemas.server.ClientCommand.safeParse(command).success) return fail('BAD_INPUT', 'not in wire.ts');
    const actor = await this.#actorFor(to, caller);
    if (!actor.ok) return actor;
    // It belongs to a line, and there is none here to bring up to date.
    if (command.type === 'resume') return { ok: true, value: null };
    if (command.type !== 'run_command') return actor.value.send(caller, command);
    const { command: id, input, idempotencyKey } = command;
    return { ok: true, value: withoutDetail(await actor.value.run(caller, id, input, idempotencyKey)) };
  }

  async run(...[to, caller, id, input, key]: Parameters<SocketDoor['run']>): Promise<CommandAnswer> {
    const actor = await this.#actorFor(to, caller);
    return actor.ok ? withoutDetail(await actor.value.run(caller, id, input, key)) : failedOf(actor.error);
  }

  async request(to: ActorKey, ask: ActRequest): Promise<Result<void>> {
    return this.#needs.actor(to).request?.(ask) ?? notTaken(to, 'request');
  }

  async receipt(to: ActorKey, receipt: ActReceipt): Promise<Result<void>> {
    return this.#needs.actor(to).receipt?.(receipt) ?? notTaken(to, 'receipt');
  }

  /** Its lines go once it's gone, so a device that comes back at once finds nothing half taken down. */
  async destroy(key: ActorKey): Promise<Result<void>> {
    const gone = (await this.#needs.actor(key).destroy?.()) ?? notTaken(key, 'destroy');
    if (gone.ok)
      for (const line of [...(this.#lines.get(nameOf(key)) ?? [])]) line.end(closingOf({ code: 'NOT_FOUND' }));
    return gone;
  }

  async #actorFor(to: ActorKey, caller: Caller): Promise<Result<LiveActor>> {
    const isHere = to[0] !== 'quota' && to[1] === caller.workspaceId;
    if (!isHere) return fail('NOT_FOUND', `${nameOf(to)} isn't in ${caller.workspaceId}`);
    const may = await this.#needs.access.require(caller, 'use', to);
    return may.ok ? { ok: true, value: this.#needs.actor(to) } : may;
  }
}
