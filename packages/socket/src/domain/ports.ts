import type {
  ActReceipt,
  ActRequest,
  Caller,
  ChatMessage,
  ClientCommand,
  CommandAnswer,
  MessageId,
  Millis,
  Result,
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
export type Writing = { readonly messageId: MessageId; readonly body: ChatMessage['parts'] };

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
