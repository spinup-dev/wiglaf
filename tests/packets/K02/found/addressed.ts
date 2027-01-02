// How an actor speaks to one device or one person. The captain decided it on January 2, 2027, and nothing in contracts/ names it:
//
//   send(caller, command, line?)  and  run(caller, commandId, input, idempotencyKey, line?)   of LiveActor learn which line asked. `line` is an
//       opaque object that the door makes for each open line. It's compared by identity. A call through the door's own send() or run() has none.
//   left?(line)   of LiveActor: once for each line that reached the actor, whatever ended it.
//   tell(actor, event, only?)   `only` is { line } for one device, or { user } for one person on all their lines to this actor.
//   hand_frame, hand_signal, hand_terminal and doc_sync never go out without `only`. Told without it they reach nobody, and `report` hears of it.
//
// These shapes stand beside those of ../door.ts, which a checker may not change.
import type {
  ActorKey,
  Caller,
  ClientCommand,
  CommandAnswer,
  Result,
  ServerEvent,
  UserId,
} from '../../../../packages/protocol/src/index.ts';
import type { Actor } from '../actor.ts';
import type { SocketDoor } from '../door.ts';

/** Undefined as long as the door doesn't say it. */
export type AskingLine = object | undefined;
export type Only = { line: AskingLine } | { user: UserId };
interface AddressingDoor {
  tell(actor: ActorKey, event: ServerEvent, only?: Only): void;
}
export const tellOnly = (door: SocketDoor, to: ActorKey, event: ServerEvent, only: Only): void =>
  (door as unknown as AddressingDoor).tell(to, event, only);

interface Asked {
  caller: Caller;
  type: ClientCommand['type'];
  line: AskingLine;
}
export interface Ears {
  /** Each message that came, and from which line. */
  readonly asked: Asked[];
  /** The lines that the actor was told are gone. */
  readonly left: object[];
}
/** The same actor, and it notes which line spoke to it. `reply` is what it does at once. */
export const listening = (
  actor: Actor,
  reply: (command: ClientCommand, line: AskingLine) => void = () => undefined,
): Ears => {
  const ears: Ears = { asked: [], left: [] };
  const send = async (caller: Caller, command: ClientCommand, line?: object): Promise<Result<unknown>> => {
    ears.asked.push({ caller, type: command.type, line });
    reply(command, line);
    return { ok: true, value: null };
  };
  const run = async (...[caller, , , , line]: [Caller, string, unknown, string, object?]): Promise<CommandAnswer> => {
    ears.asked.push({ caller, type: 'run_command', line });
    return { kind: 'done', output: null };
  };
  Object.assign(actor, { send, run, left: (line: object) => ears.left.push(line) });
  return ears;
};
