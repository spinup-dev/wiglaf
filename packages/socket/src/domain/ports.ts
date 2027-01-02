import type {
  Access,
  ActorDoor,
  ActorKey,
  ActorToken,
  ActReceipt,
  ActRequest,
  Caller,
  ChatMessage,
  ClientCommand,
  Clock,
  CommandAnswer,
  MessageId,
  Millis,
  Result,
  ServerEvent,
  StoredEvent,
} from '../../../protocol/src/index.ts';

/** The part of a standard WebSocket that the door uses, seen from the server. */
export interface Socket {
  readonly readyState: number;
  /** Bytes that the other side hasn't read yet. It has to be true, or a slow device is never noticed. */
  readonly bufferedAmount: number;
  send(text: string): void;
  close(code?: number, reason?: string): void;
  /** Ends it without sending what still waits, as `ws` has it. Without this, what was sent before close() may still arrive. */
  terminate?(): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  addEventListener(type: 'close' | 'error', listener: (event: object) => void): void;
}

/** Runs something once, at a time of the same clock. Gives back what calls it off. */
export interface Timer {
  at(when: Millis, run: () => void): () => void;
}

/** A text that is being written, as it is at this moment. */
export interface Writing {
  readonly messageId: MessageId;
  readonly body: ChatMessage['parts'];
}

/** What the door needs from one actor. */
export interface LiveActor {
  /** `ui_events`. `last` is the highest seq there ever was, also when its row is gone. `after` gives the rows behind a seq, in order. */
  readonly events: { last(): Promise<number>; after(seq: number, limit: number): Promise<readonly StoredEvent[]> };
  /** Not a promise: nothing can come in between. */
  writing(): readonly Writing[];
  /** Every message but `resume` and `run_command`. */
  send(caller: Caller, command: ClientCommand): Promise<Result<unknown>>;
  run(caller: Caller, commandId: string, input: unknown, idempotencyKey: string): Promise<CommandAnswer>;
  /** Only an agent has the next two. */
  request?(ask: ActRequest): Promise<Result<void>>;
  receipt?(receipt: ActReceipt): Promise<Result<void>>;
  destroy?(): Promise<Result<void>>;
}

/** Something threw where nothing should. Without the error's own words: they may hold what a person wrote. */
export interface Fault {
  readonly at: 'opening' | 'reading events' | 'command';
  readonly actor: string;
  readonly traceId: string;
  readonly error: string;
}

export interface SocketNeeds {
  readonly clock: Clock;
  readonly timer: Timer;
  readonly access: Pick<Access, 'require'>;
  actor(key: ActorKey): LiveActor;
  report?(fault: Fault): void;
}

export interface SocketDoor extends ActorDoor {
  /** A device's socket for one actor. The token's signature was checked before. What it says is checked here. */
  open(to: ActorKey, caller: Caller, token: ActorToken, socket: Socket): void;
  /** To everyone who has this actor open. It waits for nobody. A stored event is told once its row is there, a piece of text once
   *  it's in `writing()`. */
  tell(actor: ActorKey, event: ServerEvent): void;
}
