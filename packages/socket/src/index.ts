import { LiveDoor } from './application/actor-door.ts';
import type { SocketDoor, SocketNeeds } from './domain/ports.ts';

export type { Fault, LiveActor, Socket, SocketDoor, SocketNeeds, Timer, Writing } from './domain/ports.ts';

export const createActorDoor = (needs: SocketNeeds): SocketDoor => new LiveDoor(needs);
