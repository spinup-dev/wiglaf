import type { ActorKey, ActorToken, Caller, ClientCommand, ServerEvent, UserId } from '../../../protocol/src/index.ts';
import { BROKEN, type Closing, COME_BACK, closingOf, NO_TOKEN } from '../domain/closing.ts';
import type { Fault, SocketNeeds } from '../domain/door.ts';
import { MOST_HELD } from '../domain/limits.ts';
import { failedOf, readMessage } from '../domain/messages.ts';
import type { LiveActor, Socket } from '../domain/ports.ts';
import { endOf, isTokenFor, nameOf } from '../domain/token.ts';
import { askActor } from './ask-actor.ts';
import { Flow } from './flow.ts';
import { Outlet } from './outlet.ts';

export interface Asked {
  readonly to: ActorKey;
  readonly caller: Caller;
  readonly token: ActorToken;
  readonly socket: Socket;
}
/** There once the actor may be spoken to, and not before. */
interface Joined {
  readonly actor: LiveActor;
  readonly flow: Flow;
}

/** One device's line to one actor, from the moment its socket is given until it's closed. */
export class Line {
  readonly #needs: SocketNeeds;
  readonly #asked: Asked;
  readonly #outlet: Outlet;
  readonly #onEnd: () => void;
  #joined: Joined | undefined;
  #isOver = false;
  #isOpen = false;
  #held: unknown[] = [];
  #callOffEnd = (): void => undefined;

  constructor(needs: SocketNeeds, asked: Asked, onEnd: () => void) {
    this.#needs = needs;
    this.#asked = asked;
    this.#outlet = new Outlet(asked.socket);
    this.#onEnd = onEnd;
  }

  isOf(user: UserId): boolean {
    return this.#asked.caller.onBehalfOf === user;
  }

  async open(): Promise<void> {
    const { to, caller, token, socket } = this.#asked;
    socket.addEventListener('message', ({ data }) => this.#hear(data));
    socket.addEventListener('close', () => this.end(COME_BACK));
    socket.addEventListener('error', () => this.end(COME_BACK));
    if (!isTokenFor(to, caller, token, this.#needs.clock.now())) return this.end(NO_TOKEN);
    this.#callOffEnd = this.#needs.timer.at(endOf(token), () => this.end(NO_TOKEN));
    try {
      await this.#join();
    } catch (error) {
      this.#breaks('opening', error);
    }
  }

  tell(event: ServerEvent, text: string): void {
    if (this.#isGood()) this.#joined?.flow.tell(event, text);
  }

  /** From here on nothing goes out, and nothing that the device says is done. */
  end(closing: Closing): void {
    if (this.#isOver) return;
    this.#isOver = true;
    this.#held = [];
    this.#callOffEnd();
    this.#joined?.flow.stop();
    this.#outlet.close(closing);
    this.#onEnd();
  }

  /** The timer ends a line too, but a program that was held up runs it late. */
  #isGood(): boolean {
    if (!this.#isOver && this.#needs.clock.now() >= endOf(this.#asked.token)) this.end(NO_TOKEN);
    return !this.#isOver;
  }

  async #join(): Promise<void> {
    const { to, caller } = this.#asked;
    const may = await this.#needs.access.require(caller, 'use', to);
    if (!this.#isGood()) return;
    if (!may.ok) return this.end(closingOf(may.error));
    const actor = this.#needs.actor(to);
    const flow = this.#flowOf(actor);
    this.#joined = { actor, flow };
    await flow.greet();
    if (!this.#isGood()) return;
    // It went before anybody listened, so no `close` will come.
    if (!this.#outlet.isOpen) return this.end(COME_BACK);
    this.#isOpen = true;
    for (const data of this.#held.splice(0)) this.#hear(data);
  }

  #flowOf(actor: LiveActor): Flow {
    const { clock, timer } = this.#needs;
    return new Flow({
      actor,
      outlet: this.#outlet,
      after: (ms, run) => timer.at(clock.now() + ms, run),
      giveUp: () => this.end(COME_BACK),
      broke: (error) => this.#breaks('reading events', error),
    });
  }

  #hear(data: unknown): void {
    if (!this.#isGood()) return;
    if (this.#isOpen && this.#joined) this.#take(this.#joined, data);
    else this.#hold(data);
  }

  #take({ actor, flow }: Joined, data: unknown): void {
    const heard = readMessage(data);
    if (heard.kind === 'refused') this.#refuse(heard.idempotencyKey);
    else if (heard.command.type === 'resume') flow.resume(heard.command.lastSeq);
    else void this.#ask(actor, heard.command);
  }

  #hold(data: unknown): void {
    this.#held.push(data);
    if (this.#held.length > MOST_HELD) this.end(COME_BACK);
  }

  #refuse(idempotencyKey: string | undefined): void {
    if (idempotencyKey === undefined) return;
    this.#answer({ type: 'command_answer', idempotencyKey, answer: failedOf({ code: 'BAD_INPUT' }) });
  }

  async #ask(actor: LiveActor, command: ClientCommand): Promise<void> {
    const answer = await askActor({
      actor,
      caller: this.#asked.caller,
      command,
      broke: (error) => this.#report('command', error),
    });
    if (!('idempotencyKey' in command)) return;
    this.#answer({ type: 'command_answer', idempotencyKey: command.idempotencyKey, answer });
  }

  /** An answer is never left out. When too much waits already, the line goes: the same key gets the same answer on the next one. */
  #answer(event: ServerEvent): void {
    if (!this.#isGood()) return;
    if (this.#outlet.isStuck()) this.end(COME_BACK);
    else this.#outlet.say(event);
  }

  #breaks(at: Fault['at'], error: unknown): void {
    this.#report(at, error);
    this.end(BROKEN);
  }

  #report(at: Fault['at'], error: unknown): void {
    const { to, caller } = this.#asked;
    const name = error instanceof Error ? error.name : typeof error;
    this.#needs.report?.({ at, actor: nameOf(to), traceId: caller.traceId, error: name });
  }
}
