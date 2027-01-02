// The door behind a real server, and devices with the WebSocket that Node has of its own. Time is real here.
import { setTimeout as wait } from 'node:timers/promises';
import type {
  ActorKey,
  ActorToken,
  ClientCommand,
  MessageId,
  ServerEvent,
  StoredEvent,
  UserId,
} from '../../../../packages/protocol/src/index.ts';
import { Actor, ANSWER } from '../actor.ts';
import { buildDoor, nameOf, type SocketDoor } from '../door.ts';
import { AGENT, CHANNEL, callerOf, MAYA, WS } from '../world.ts';
import { type Only, tellOnly } from './addressed.ts';
import { Road } from './road.ts';
import { type ServerSocket, serve } from './server.ts';

const isStored = (event: ServerEvent): event is StoredEvent => 'seq' in event && 'at' in event;

export class RealWorld {
  readonly door: SocketDoor;
  /** The server's end of each line, in the order they were opened. */
  readonly sockets: ServerSocket[] = [];
  readonly closedAt = new Map<ServerSocket, number>();
  seconds = 900;
  #port = 0;
  #stop = (): void => undefined;
  readonly #actors = new Map<string, Actor>();
  readonly #devices: Phone[] = [];

  constructor() {
    this.door = buildDoor({
      clock: { now: Date.now },
      timer: {
        at: (when, run) => {
          const one = setTimeout(run, when - Date.now());
          return () => clearTimeout(one);
        },
      },
      access: { require: async () => ({ ok: true, value: undefined }) },
      actor: (key) => this.actor(key),
    });
  }
  async start(): Promise<this> {
    const { port, stop } = await serve((socket, path) => this.#welcome(socket, path));
    this.#port = port;
    this.#stop = stop;
    return this;
  }
  stop(): void {
    for (const device of this.#devices) device.leave();
    this.#stop();
  }
  actor(key: ActorKey = AGENT): Actor {
    const made =
      this.#actors.get(nameOf(key)) ??
      new Actor(key, Date.now, (event, only?: Only) => tellOnly(this.door, key, event, only));
    this.#actors.set(nameOf(key), made);
    return made;
  }
  async device(who: UserId = MAYA, to: ActorKey = AGENT): Promise<Phone> {
    const road = await new Road(this.#port).open();
    const device = new Phone(road, `/${who}/${to === CHANNEL ? 'channel' : 'agent'}`);
    this.#devices.push(device);
    device.connect();
    await until(() => device.types.includes('replay_done'));
    return device;
  }
  #welcome(socket: ServerSocket, path: string): void {
    const [, who, what] = path.split('/');
    const to = what === 'channel' ? CHANNEL : AGENT;
    const sub = who as UserId;
    const iat = Date.now() / 1000;
    const jti = `token-${this.sockets.length}` as ActorToken['jti'];
    this.sockets.push(socket);
    socket.addEventListener('close', () => this.closedAt.set(socket, Date.now()));
    const token: ActorToken = {
      sub,
      ws: WS,
      role: 'member',
      actors: [nameOf(to)],
      iat,
      exp: iat + this.seconds,
      jti,
    };
    this.door.open(to, callerOf(sub), token, socket);
  }
}

/** A device as wire.ts describes it: it says where it was, and comes back when its line breaks. */
export class Phone {
  readonly road: Road;
  readonly events: StoredEvent[] = [];
  readonly answers: Extract<ServerEvent, { type: 'command_answer' }>[] = [];
  /** The kinds of all it heard, over all its lines. */
  readonly types: string[] = [];
  readonly texts = new Map<MessageId, string>();
  readonly lengths: { at: number; length: number }[] = [];
  readonly closes: { code: number; reason: string; at: number }[] = [];
  readonly faults: string[] = [];
  comesBack = true;
  lastSeq = 0;
  readonly #path: string;
  #line: WebSocket | undefined;

  constructor(road: Road, path: string) {
    this.road = road;
    this.#path = path;
  }
  connect(): void {
    const line = new WebSocket(`ws://127.0.0.1:${this.road.port}${this.#path}`);
    this.#line = line;
    line.addEventListener('message', ({ data }) => {
      if (line === this.#line) this.#take(JSON.parse(String(data)));
    });
    line.addEventListener('close', ({ code, reason }) => {
      this.closes.push({ code, reason, at: Date.now() });
      if (this.comesBack && line === this.#line) setTimeout(() => this.connect(), 5);
    });
  }
  say(command: ClientCommand): void {
    this.#line?.send(JSON.stringify(command));
  }
  leave(): void {
    this.comesBack = false;
    this.road.close();
  }
  /** How many of its lines came as far as the live flow. */
  get opens(): number {
    return this.types.filter((type) => type === 'replay_done').length;
  }
  text(messageId = ANSWER): string {
    return this.texts.get(messageId) ?? '';
  }

  #take(event: ServerEvent): void {
    this.types.push(event.type);
    if (event.type === 'hello') this.say({ type: 'resume', lastSeq: this.lastSeq });
    if (event.type === 'command_answer') this.answers.push(event);
    if (isStored(event)) this.#takeStored(event);
    this.#takeText(event);
  }
  #takeStored(event: StoredEvent): void {
    if (event.seq <= this.lastSeq) this.faults.push(`${event.seq} came after ${this.lastSeq}`);
    this.lastSeq = event.seq;
    this.events.push(event);
  }
  #takeText(event: ServerEvent): void {
    if (event.type === 'token_delta' && !event.reasoning)
      this.texts.set(event.messageId, this.text(event.messageId) + event.delta);
    if (event.type === 'message_snapshot')
      this.texts.set(event.messageId, event.body.map((part) => (part.kind === 'text' ? part.text : '')).join(''));
    if (event.type === 'token_delta' || event.type === 'message_snapshot')
      this.lengths.push({ at: Date.now(), length: this.text(event.messageId).length });
  }
}

/** Looks every 5 ms. This Mac may be busy, so it waits long before it gives up. */
export const until = async (isSo: () => boolean, ms = 15_000): Promise<void> => {
  const end = Date.now() + ms;
  while (!isSo()) {
    if (Date.now() > end) throw new Error(`It never came to this: ${isSo}`);
    await wait(5);
  }
};
