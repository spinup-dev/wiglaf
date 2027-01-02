// The other side: one actor with its list of events and its done_commands, as SPEC.md 5.3 and contracts/protocol/wire.ts say.
// It does nothing by itself. A test tells it what to answer, when to hold an answer back, and when to lose one.
import type {
  ClientCommand,
  CommandAnswer,
  LiveEvent,
  Millis,
  ServerEvent,
  StoredEvent,
} from '../../../packages/protocol/src/index.ts';
import { COMMANDS, schemas } from '../../../packages/protocol/src/index.ts';
import type { LineListener } from './built.ts';

type WithoutSeq<E> = E extends unknown ? Omit<E, 'seq' | 'at'> : never;
export type Told = WithoutSeq<StoredEvent>;
/** A thing with a key that reached the actor. `what` is the command's id, or the message's type. */
export interface Act {
  key: string;
  what: string;
  input: unknown;
}
/** What a test makes of a thing that comes in. 'lost before': it never arrives. 'lost after': it's done, and the answer is lost. Both end the line. */
export type Fate = CommandAnswer | 'lost before' | 'lost after';
/** A command that gives nothing says null: without `output`, JSON leaves the field out, and the schema of packages/protocol refuses the answer. */
export const DONE: CommandAnswer = { kind: 'done', output: null };
/** More than this many events behind, and the client starts again. */
const MOST_MISSED = 500;
const riskOf = (what: string): string | undefined => COMMANDS[what as keyof typeof COMMANDS]?.risk;

export class Connection {
  readonly listener: LineListener;
  #isFlowing = false;
  #isOpen = true;
  constructor(listener: LineListener) {
    this.listener = listener;
  }
  get isOpen(): boolean {
    return this.#isOpen;
  }
  get isFlowing(): boolean {
    return this.#isOpen && this.#isFlowing;
  }
  flow(isFlowing: boolean): void {
    this.#isFlowing = isFlowing;
  }
  say(event: ServerEvent): void {
    if (this.#isOpen) this.listener.heard(JSON.stringify(event));
  }
  end(code: number): void {
    if (!this.#isOpen) return;
    this.#isOpen = false;
    this.listener.closed(code);
  }
}

export class Actor {
  readonly #now: () => Millis;
  readonly #done = new Map<string, { body: string; answer: CommandAnswer }>();
  readonly #held: { go(): void; lost(): void }[] = [];
  /** Every message that came in, as it came, also the ones without a key. */
  readonly heard: ClientCommand[] = [];
  /** What was only looked up, each time. */
  readonly reads: Act[] = [];
  /** What it really did, once each, in order. */
  readonly did: Act[] = [];
  /** What no honest client sends: a broken message, or one key for two things. */
  readonly faults: string[] = [];
  readonly events: StoredEvent[] = [];
  readonly lines = new Set<Connection>();
  /** The answer that's being written, for the one snapshot after a break. */
  writing: Extract<LiveEvent, { type: 'message_snapshot' }> | null = null;
  decide: (act: Act) => Fate = () => DONE;
  isHolding = false;
  seq = 0;
  constructor(now: () => Millis) {
    this.#now = now;
  }

  /** Something changed. It's kept, and told to everyone who listens. */
  tell(told: Told): StoredEvent {
    this.seq += 1;
    const event = { ...told, seq: this.seq, at: this.#now() } as StoredEvent;
    this.events.push(event);
    this.live(event);
    return event;
  }
  /** Something that isn't kept, or a kept one that's said again or out of turn. */
  live(event: ServerEvent): void {
    for (const line of this.lines) if (line.isFlowing) line.say(event);
  }
  release(): void {
    this.isHolding = false;
    for (const held of this.#held.splice(0)) held.go();
  }
  /** What was under way is gone. */
  lose(): void {
    for (const held of this.#held.splice(0)) held.lost();
  }
  welcome(line: Connection): void {
    this.lines.add(line);
    line.say({ type: 'hello', protocol: 1, seq: this.seq });
  }
  hear(line: Connection, text: string): void {
    const read = schemas.server.ClientCommand.safeParse(JSON.parse(text));
    if (!read.success) {
      this.faults.push(`it can't read ${text}`);
      return;
    }
    const message = read.data;
    if (message.type === 'resume') {
      this.heard.push(message);
      this.#replay(line, message.lastSeq);
    } else if ('idempotencyKey' in message) this.#keyed(line, message);
    else this.heard.push(message);
  }
  /** One thing with a key, from the line or from the command route. Without an answer the connection is lost. */
  act(act: Act): CommandAnswer | null {
    if (riskOf(act.what) === 'read') return this.#look(act);
    const body = JSON.stringify([act.what, act.input]);
    const before = this.#done.get(act.key);
    if (before && before.body !== body) this.faults.push(`${act.key} came back with other content`);
    if (before) return before.answer;
    const fate = this.decide(act);
    if (fate === 'lost before') return null;
    const answer = fate === 'lost after' ? DONE : fate;
    // What was refused isn't done, so the same key may try again.
    if (answer.kind !== 'failed') {
      this.did.push(act);
      this.#done.set(act.key, { body, answer });
    }
    return fate === 'lost after' ? null : answer;
  }
  /** Runs now, or once the test lets go. */
  whenReleased(go: () => void, lost: () => void = () => undefined): void {
    if (this.isHolding) this.#held.push({ go, lost });
    else go();
  }

  #look(act: Act): CommandAnswer | null {
    const fate = this.decide(act);
    if (fate === 'lost before') return null;
    this.reads.push(act);
    return fate === 'lost after' ? null : fate;
  }
  #keyed(line: Connection, message: Extract<ClientCommand, { idempotencyKey: string }>): void {
    const { idempotencyKey: key, type, ...input } = message;
    const act: Act =
      message.type === 'run_command'
        ? { key, what: message.command, input: message.input }
        : { key, what: type, input };
    this.whenReleased(() => {
      const answer = this.act(act);
      if (answer || this.#done.has(key)) this.heard.push(message);
      if (answer) line.say({ type: 'command_answer', idempotencyKey: key, answer });
      else line.end(1006);
    });
  }
  #replay(line: Connection, lastSeq: number): void {
    const missed = this.events.filter((event) => event.seq > lastSeq);
    if (missed.length > MOST_MISSED) {
      line.say({ type: 'reload_needed' });
    } else for (const event of missed) line.say(event);
    if (this.writing) line.say(this.writing);
    line.say({ type: 'replay_done', seq: this.seq });
    line.flow(true);
  }
}
