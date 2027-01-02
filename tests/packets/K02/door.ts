// What K02 builds, as its tests call it. This file is the one place that says so. What it doesn't name is the builder's own.
//
// `createActorDoor(needs)` of packages/socket gives the ActorDoor of contracts/protocol/services.ts, and two things more:
//
//   open(to, caller, token, socket)   A device's socket for one actor. Whoever took the HTTP request has read the token, checked its
//                                     signature and made the Caller. The door looks at the rest itself: the token's end, its person, its
//                                     workspace and its actors, and `access.require(caller, 'use', to)`.
//                                     It listens from the moment it's called, since a device may speak as soon as its socket is open.
//                                     A socket that may not be open is closed, and nothing was sent on it.
//   tell(actor, event, only?)         An actor tells everyone who has it open, or only one line, or only one person's lines. It returns at once
//                                     and waits for nobody. A stored event is told once its row is there, in the order of `seq`. A piece of
//                                     text is told once it's in `writing()`.
//
// Who gets what. Decided by the captain, after K02's checker found that while one person has control of a computer, a colleague with the same
// page open got the same pictures:
//   - The door makes one opaque object for each open line, and gives it to the actor with everything that line asks: the last argument of
//     `send()` and `run()`. It's compared by identity, and nothing else may be read from it. The gateway's own calls have none.
//   - `tell(actor, event, { line })` reaches that line, and `{ user }` each line which that person has open to this actor. Without an addressee
//     everyone who has it open gets the event, but for these four:
//   - `hand_frame`, `hand_terminal`, `hand_signal` and `doc_sync` never go out without an addressee. Then they reach nobody, and the door
//     says so to `report`.
//   - `left(line)` tells the actor, once, that a line which had reached it has ended, for whatever reason.
//
// On the line, where wire.ts leaves it open (W02's tests expect the same):
//   - One message is the JSON of one text frame, both ways.
//   - The server says `hello` first, with the last seq. Only after `resume` comes anything else: what was missed, in order, then one
//     `message_snapshot` for each text that's being written, then the live flow. `replay_done` stands before or after the snapshots.
//   - A later `resume` on the same line is answered again, from the place it names. The live flow goes on, once.
//   - After `reload_needed` the line goes on by itself, as after a `resume` from now. A `resume` with hello's seq is fine too.
//   - Each message with an idempotencyKey gets a `command_answer` with that key, on the line that sent it and on no other.
//     For all but `run_command` it's made from what `send()` gave back. Never with the error's `detail`.
//
// ActorToken, where wire.ts leaves it open: `iat` and `exp` are in seconds, as in every JWT. `actors` has ActorKeys, joined with '/'.
import type {
  Access,
  ActorDoor,
  ActorKey,
  ActorToken,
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
  UserId,
} from '../../../packages/protocol/src/index.ts';
import { createActorDoor } from '../../../packages/socket/src/index.ts';

/** The part of a standard WebSocket that the door uses, seen from the server. `bufferedAmount` is what the other side hasn't read yet. */
export interface Socket {
  readonly readyState: number;
  readonly bufferedAmount: number;
  send(text: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  addEventListener(type: 'close' | 'error', listener: (event: object) => void): void;
}
/** Runs something once, at a time of the same clock. Gives back what calls it off. */
export interface Timer {
  at(when: Millis, run: () => void): () => void;
}
/** One open line, as an actor knows it. The door makes it, and it's good for nothing but to be compared and given back. */
export type OpenLine = object;
/** Whom an event is for. */
export type Only = { line: OpenLine } | { user: UserId };
/** What the door needs from an actor. */
export interface LiveActor {
  /** The table `ui_events`. `after` gives the rows behind a seq, in order, and never more than `limit`. */
  events: { last(): Promise<number>; after(seq: number, limit: number): Promise<readonly StoredEvent[]> };
  /** The texts that are being written, each as it is at this moment. Not a promise: nothing can come in between. */
  writing(): readonly { messageId: MessageId; body: ChatMessage['parts'] }[];
  /** Every message of a device but `resume` and `run_command`. */
  send(caller: Caller, command: ClientCommand, line?: OpenLine): Promise<Result<unknown>>;
  run(
    ...asked: [caller: Caller, commandId: string, input: unknown, idempotencyKey: string, line?: OpenLine]
  ): Promise<CommandAnswer>;
  left?(line: OpenLine): void;
}
export interface SocketNeeds {
  clock: Clock;
  timer: Timer;
  access: Pick<Access, 'require'>;
  actor(key: ActorKey): LiveActor;
  /** For the log. What stands in a fault is the builder's own, but never what a person wrote. */
  report?(fault: object): void;
}
export interface SocketDoor extends ActorDoor {
  open(to: ActorKey, caller: Caller, token: ActorToken, socket: Socket): unknown;
  tell(actor: ActorKey, event: ServerEvent, only?: Only): void;
}

export const nameOf = (key: ActorKey): string => key.join('/');

export const buildDoor = (needs: SocketNeeds): SocketDoor => {
  const made: object = (createActorDoor as (needs: SocketNeeds) => object)(needs);
  const missing = ['open', 'tell'].filter((name) => !(name in made));
  if (missing.length) throw new Error(`not built: K02. createActorDoor() gives no ${missing.join(' and no ')}`);
  return made as SocketDoor;
};
