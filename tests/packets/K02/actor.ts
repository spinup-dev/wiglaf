// An agent as the door sees it: the rows of ui_events, the texts that are being written, and who did what.
import type {
  ActorKey,
  Caller,
  ChannelId,
  ClientCommand,
  CommandAnswer,
  MessageId,
  Millis,
  Result,
  ServerEvent,
  StoredEvent,
  TurnId,
} from '../../../packages/protocol/src/index.ts';
import type { LiveActor, Only, OpenLine } from './door.ts';

type WithoutPlace<E> = E extends unknown ? Omit<E, 'seq' | 'at'> : never;
/** A stored event before it has its row. */
export type News = WithoutPlace<StoredEvent>;
export const TURN = 'turn-1' as TurnId;
export const MAIN = 'main' as ChannelId;
export const ANSWER = 'message-1' as MessageId;

/** A read of ui_events that the test lets go on when it wants. */
export interface Held {
  /** True once the door is waiting for it. */
  readonly isAsked: boolean;
  letGo(): void;
}

export class Actor implements LiveActor {
  readonly key: ActorKey;
  readonly rows: StoredEvent[] = [];
  /** Everything that a device asked of it, and who asked. */
  readonly got: { caller: Caller; command: ClientCommand }[] = [];
  /** The line that asked last. */
  askedBy: OpenLine | undefined;
  /** What it answers to all but `run_command`. */
  answers: (command: ClientCommand) => Result<unknown> = () => ({ ok: true, value: null });
  runs: (commandId: string, input: unknown) => CommandAnswer = (commandId, input) => ({
    kind: 'done',
    output: { commandId, input },
  });

  private readonly texts = new Map<MessageId, { text: string; isOpen: boolean }>();
  private readonly tell: (event: ServerEvent, only?: Only) => void;
  private readonly now: () => Millis;
  private seq = 0;
  private held: { gate: Promise<void>; sees: 'before' | 'after'; asked(): void } | undefined;

  constructor(key: ActorKey, now: () => Millis, tell: (event: ServerEvent, only?: Only) => void) {
    this.key = key;
    this.now = now;
    this.tell = tell;
  }

  // ---------------------------------------------------------------- what the door asks for
  readonly events: LiveActor['events'] = {
    last: async () => this.seq,
    after: async (seq, limit) => {
      const look = () => this.rows.filter((row) => row.seq > seq).slice(0, limit);
      const before = look();
      const held = this.held;
      held?.asked();
      await held?.gate;
      return structuredClone(held?.sees === 'after' ? look() : before);
    },
  };
  writing(): ReturnType<LiveActor['writing']> {
    return [...this.texts]
      .filter(([, { isOpen }]) => isOpen)
      .map(([messageId, { text }]) => ({ messageId, body: [{ kind: 'text', text }] }));
  }
  async send(caller: Caller, command: ClientCommand, line?: OpenLine): Promise<Result<unknown>> {
    this.askedBy = line;
    this.got.push({ caller, command });
    return this.answers(command);
  }
  async run(...[caller, command, input, idempotencyKey, line]: Parameters<LiveActor['run']>): Promise<CommandAnswer> {
    this.askedBy = line;
    this.got.push({ caller, command: { type: 'run_command', command: command as 'a.b', input, idempotencyKey } });
    return this.runs(command, input);
  }

  // ---------------------------------------------------------------- what happens in it
  /** The row first, then the word. */
  happens(news: News): StoredEvent {
    const event = { ...news, seq: this.seq + 1, at: this.now() } as StoredEvent;
    this.keeps(event);
    return event;
  }
  /** The same with a row that's given whole. */
  keeps(row: StoredEvent): void {
    this.seq = row.seq;
    this.rows.push(row);
    this.tell(row);
  }
  /** A chat was closed, and its rows went with it. So there's a hole in the seq. */
  forgets(seq: number): void {
    this.rows.splice(0, this.rows.length, ...this.rows.filter((row) => row.seq !== seq));
  }
  writes(delta: string, messageId = ANSWER): void {
    this.texts.set(messageId, { text: this.textOf(messageId) + delta, isOpen: true });
    this.tell({ type: 'token_delta', turnId: TURN, messageId, delta });
  }
  /** Its thinking is shown while it goes on, and is no part of the text. */
  thinks(delta: string, messageId = ANSWER): void {
    this.tell({ type: 'token_delta', turnId: TURN, messageId, delta, reasoning: true });
  }
  /** Another model takes over. */
  startsAgain(keep: number, messageId = ANSWER): void {
    this.texts.set(messageId, { text: this.textOf(messageId).slice(0, keep), isOpen: true });
    this.tell({ type: 'text_restart', messageId, keep });
  }
  finishes(messageId = ANSWER): void {
    this.closesText(messageId);
    this.happens({ type: 'message_completed', messageId, channelId: MAIN });
  }
  /** The text is done, and its event comes next. */
  closesText(messageId = ANSWER): void {
    this.texts.set(messageId, { text: this.textOf(messageId), isOpen: false });
  }
  tells(event: ServerEvent, only?: Only): void {
    this.tell(event, only);
  }
  textOf(messageId = ANSWER): string {
    return this.texts.get(messageId)?.text ?? '';
  }

  // ---------------------------------------------------------------- what the test holds still
  /** From now on a read waits. It has the rows as they were 'before' the wait, or as they are 'after' it. */
  holdReads(sees: 'before' | 'after'): Held {
    let isAsked = false;
    let open = (): void => {};
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const asked = (): void => {
      isAsked = true;
    };
    this.held = { gate, sees, asked };
    return {
      get isAsked() {
        return isAsked;
      },
      letGo: () => {
        this.held = undefined;
        open();
      },
    };
  }
}
