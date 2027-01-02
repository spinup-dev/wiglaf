import { LiveDoor } from './application/actor-door.ts';
import type { SocketDoor, SocketNeeds } from './domain/door.ts';

export type { Fault, SocketDoor, SocketNeeds } from './domain/door.ts';
export type { LiveActor, Socket, Timer, Writing } from './domain/ports.ts';

export const createActorDoor = (needs: SocketNeeds): SocketDoor => new LiveDoor(needs);
