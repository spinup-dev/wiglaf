import type {
  Access,
  ActorDoor,
  ActorKey,
  ActorToken,
  Caller,
  Clock,
  ServerEvent,
} from '../../../protocol/src/index.ts';
import type { LiveActor, Socket, Timer } from './ports.ts';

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
