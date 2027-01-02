import type { ActorKey, CommandAnswer, ErrorCode, Millis, ServerEvent, WorkspaceId } from '../../protocol/src/index.ts';
import { failed, type Refusal } from '../domain/answer.ts';
import type { Keyed } from '../domain/kept.ts';
import type { ClientNeeds } from '../domain/ports.ts';
import { isStored } from '../domain/touches.ts';
import { hasKey } from '../domain/way.ts';
import { ActorLine, type LineState } from './actor-line.ts';
import type { ShelfKeep } from './keep.ts';
import { Lost } from './lost.ts';
import { Outbox } from './outbox.ts';
import { type Question, Reads } from './reads.ts';
import type { Pass, Routes } from './routes.ts';
import type { Sendable } from './types.ts';
import { isWatch, Watching } from './watching.ts';

type Needs = {
  needs: ClientNeeds;
  routes: Routes;
  shelf: ShelfKeep;
  pass(): Promise<Pass | null>;
  hear(event: ServerEvent): void;
  /** The line, or what waits, isn't as it was. */
  changed(): void;
  refused(why: Refusal): void;
};
/** How long a switch to another workspace waits for what's still going out. */
const PATIENCE: Millis = 5000;

/** One open workspace: its line, what was read there, and what still has to go out. Nothing of it outlives `leave()`. */
export class Workspace {
  readonly id: WorkspaceId;
  readonly reads: Reads;
  readonly outbox: Outbox;
  readonly #on: Needs;
  readonly #line: ActorLine;
  readonly #watching = new Watching();
  #whenMoved: (() => void)[] = [];

  constructor(id: WorkspaceId, on: Needs, state: LineState) {
    this.id = id;
    this.#on = on;
    const { needs, shelf, changed, refused } = on;
    this.#line = new ActorLine(
      needs,
      { pass: on.pass, hear: (event) => this.#hear(event), became: () => this.#became() },
      state,
    );
    const shared = { clock: needs.clock, shelf, state: () => this.#line.state };
    this.reads = new Reads({ ...shared, look: (question) => this.look(question) });
    this.outbox = new Outbox({ ...shared, changed, refused, carry: (message, actor) => this.#carry(message, actor) });
  }
  get line(): LineState {
    return this.#line.state;
  }
  open(): void {
    this.#line.open();
    void this.#on.shelf.tidy();
  }

  #hear(event: ServerEvent): void {
    if (isStored(event)) {
      this.outbox.hear(event);
      this.reads.hear(event);
    }
    if (event.type === 'reload_needed') this.reads.startOver();
    this.#on.hear(event);
  }
  #became(): void {
    const { state } = this.#line;
    if (state === 'online') for (const watch of this.#watching.all()) this.#line.tell(watch);
    this.outbox.became(state);
    this.reads.became(state);
    for (const moved of this.#whenMoved.splice(0)) moved();
    this.#on.changed();
  }

  #carry(message: Keyed, on?: ActorKey): Promise<CommandAnswer> {
    if (!on || message.type !== 'run_command') return this.#line.ask(message);
    const { command, input, idempotencyKey: key } = message;
    return this.#on.routes.command({ ws: this.id, command, input, on, key });
  }
  press(message: Sendable, { key, on }: { key: string; on?: ActorKey | undefined }): Promise<CommandAnswer> {
    return this.outbox.press({ ...message, idempotencyKey: key } as Keyed, on);
  }
  /** Asks once. While the line is coming back it waits for it, and null says that there's none. */
  async look(question: Question): Promise<CommandAnswer | null> {
    while (this.line !== 'offline') {
      if (this.line === 'behind') await new Promise<void>((moved) => this.#whenMoved.push(moved));
      const answer = this.line === 'online' ? await this.#askOnce(question).catch(nothingIfLost) : null;
      // Over HTTP it got nowhere while the line stands. Trying at once again wouldn't help.
      if (answer || question.on) return answer;
    }
    return null;
  }
  #askOnce({ command, input, on }: Question): Promise<CommandAnswer> {
    if (on) return this.#on.routes.command({ ws: this.id, command, input, on });
    return this.#line.ask({ type: 'run_command', command, input, idempotencyKey: this.#on.needs.newKey() });
  }
  /** For what has no key, and so no answer. It's never kept, and never sent late. */
  tell(message: Sendable): CommandAnswer {
    if (hasKey(message.type)) throw new Error(`${message.type} needs a key`);
    if (isWatch(message)) this.#watching.note(message);
    // The line says `resume` itself, and only it knows from where.
    else if (message.type === 'resume') return { kind: 'done', output: undefined };
    const isOut = this.#line.tell(message as Parameters<ActorLine['tell']>[0]);
    return isOut || isWatch(message) ? { kind: 'done', output: undefined } : failed('PROVIDER_DOWN');
  }

  /** The tab closes. What waits stays on the device. */
  close(): void {
    this.#stop();
  }
  #stop(code?: ErrorCode): void {
    this.#line.close();
    this.outbox.end(code);
    this.reads.end();
    for (const moved of this.#whenMoved.splice(0)) moved();
  }
  /** Waits a little for what's still going out. */
  finish(): Promise<void> {
    return this.outbox.drained(PATIENCE);
  }
  /** Tells everyone who still waits that it didn't go, and leaves nothing behind. */
  async leave(code: ErrorCode): Promise<void> {
    this.#stop(code);
    await this.#on.shelf.clear();
  }
}
const nothingIfLost = (error: unknown): null => {
  if (error instanceof Lost) return null;
  throw error;
};
