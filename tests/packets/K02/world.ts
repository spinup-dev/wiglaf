// One program with its door, some actors, and people who have them open. Its clock stands still until a test moves it, and nothing here waits
// for real time.
import { setImmediate } from 'node:timers/promises';
import { expect } from 'vitest';
import type {
  ActorKey,
  ActorToken,
  AgentId,
  Caller,
  Millis,
  Result,
  UserId,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';
import { fakeClock } from '../../../packages/testkit/src/index.ts';
import { Actor } from './actor.ts';
import { Device, type DeviceOptions } from './device.ts';
import { buildDoor, nameOf, type SocketDoor, type Timer } from './door.ts';
import type { Line } from './line.ts';

export const NOW: Millis = Date.UTC(2027, 0, 5, 3, 40);
export const WS = 'ws-lantern' as WorkspaceId;
export const OTHER_WS = 'ws-northgate' as WorkspaceId;
export const MAYA = 'user-maya' as UserId;
export const ARJUN = 'user-arjun' as UserId;
/** Maya's own agent, and a channel's that she and Arjun are in. */
export const AGENT: ActorKey = ['agent', WS, 'agent-maya' as AgentId];
export const CHANNEL: ActorKey = ['agent', WS, 'agent-gala' as AgentId];

export const callerOf = (id: UserId, workspaceId: WorkspaceId = WS): Caller => ({
  workspaceId,
  by: { kind: 'person', id },
  onBehalfOf: id,
  role: 'member',
  via: 'web',
  traceId: `trace-${id}`,
});

export interface OpenOptions extends DeviceOptions {
  who?: UserId;
  to?: ActorKey;
  /** How long its token lasts from now, in seconds. */
  seconds?: number;
  /** What's different in the token. */
  token?: Partial<ActorToken>;
}
type Due = { when: Millis; run: () => void };

export class World {
  readonly clock = fakeClock(NOW);
  readonly door: SocketDoor;
  /** Holds back the answer of access.require() while it's set. */
  accessWaits: Promise<void> | undefined;

  private readonly actors = new Map<string, Actor>();
  private readonly members = new Set<string>();
  private readonly lines: Line[] = [];
  private readonly broken: unknown[] = [];
  private due: Due[] = [];

  constructor() {
    this.lets(MAYA, AGENT, CHANNEL);
    this.lets(ARJUN, CHANNEL);
    this.door = buildDoor({
      clock: this.clock,
      timer: { at: (when, run) => this.addTimer(when, run) },
      access: { require: (caller, right, on) => this.require(caller, right, on) },
      actor: (key) => this.actor(key),
    });
  }

  actor(key: ActorKey = AGENT): Actor {
    const found = this.actors.get(nameOf(key));
    if (found) return found;
    const made = new Actor(key, this.clock.now, (event, only) => this.door.tell(key, event, only));
    this.actors.set(nameOf(key), made);
    return made;
  }
  lets(who: UserId, ...keys: ActorKey[]): void {
    for (const key of keys) this.members.add(`${who} ${nameOf(key)}`);
  }
  forbids(who: UserId, ...keys: ActorKey[]): void {
    for (const key of keys) this.members.delete(`${who} ${nameOf(key)}`);
  }

  /** A device that has just opened its line. Nothing has answered yet: that takes a `settle()`. */
  opens(options: OpenOptions = {}): Device {
    const { who = MAYA, to = AGENT, seconds = 15 * 60 } = options;
    const workspaceId = to[0] === 'quota' ? WS : to[1];
    const token = (): ActorToken => {
      const iat = this.clock.now() / 1000;
      const jti = `token-${this.lines.length}` as ActorToken['jti'];
      return {
        sub: who,
        ws: workspaceId,
        role: 'member',
        actors: [nameOf(to)],
        iat,
        exp: iat + seconds,
        jti,
        ...options.token,
      };
    };
    const connect = (line: Line): void => {
      this.lines.push(line);
      this.watch(() => this.door.open(to, callerOf(who, workspaceId), token(), line));
    };
    const device = new Device(options, this.clock.now, connect);
    connect(device.line);
    return device;
  }
  async open(options: OpenOptions = {}): Promise<Device> {
    const device = this.opens(options);
    await this.settle();
    return device;
  }

  /** Lets everything happen that needs no more time. */
  async settle(): Promise<void> {
    for (let round = 0; round === 0 || this.isBusy(); round += 1) {
      if (round > 1000) expect.fail('the door never comes to rest');
      await setImmediate();
      await setImmediate();
    }
    expect(this.broken, 'the door threw').toEqual([]);
  }
  /** Time goes by, and each timer runs at its own moment. */
  async advance(ms: number): Promise<void> {
    const until = this.clock.now() + ms;
    for (let next = this.nextDue(until); next !== undefined; next = this.nextDue(until)) {
      this.clock.set(Math.max(next, this.clock.now()));
      await this.settle();
    }
    this.clock.set(until);
    await this.settle();
  }
  /** Long enough for a door that gathers pieces for a moment before it sends them: what WIR-6 gives the others. */
  async quiet(): Promise<void> {
    await this.advance(199);
  }

  private async require(caller: Caller, right: string, on?: ActorKey | string): Promise<Result<void>> {
    await this.accessWaits;
    const isIn =
      on === undefined
        ? [...this.members].some((member) => member.startsWith(`${caller.onBehalfOf} `))
        : typeof on !== 'string' && this.members.has(`${caller.onBehalfOf} ${nameOf(on)}`);
    if (!isIn) return { ok: false, error: { code: 'NOT_FOUND', detail: 'not theirs' } };
    return right === 'use'
      ? { ok: true, value: undefined }
      : { ok: false, error: { code: 'NOT_ALLOWED', detail: right } };
  }
  private watch(run: () => unknown): void {
    try {
      Promise.resolve(run()).catch((error: unknown) => this.broken.push(error));
    } catch (error) {
      this.broken.push(error);
    }
  }
  private addTimer(...[when, run]: Parameters<Timer['at']>): () => void {
    const one = { when, run };
    this.due.push(one);
    return () => {
      this.due = this.due.filter((other) => other !== one);
    };
  }
  private nextDue(until: Millis): Millis | undefined {
    const next = Math.min(...this.due.map(({ when }) => when));
    return next <= until ? next : undefined;
  }
  /** True when something happened, so that more may come of it. */
  private isBusy(): boolean {
    for (const line of this.lines) line.flow();
    const spoke = this.lines.filter((line) => line.arrive()).length > 0;
    return this.runDue() || spoke;
  }
  /** True when one ran. */
  private runDue(): boolean {
    const now = this.clock.now();
    const ready = this.due.filter(({ when }) => when <= now).sort((a, b) => a.when - b.when);
    this.due = this.due.filter((one) => !ready.includes(one));
    for (const { run } of ready) this.watch(run);
    return ready.length > 0;
  }
}

/** Numbers that look random and are the same each time. Below `limit`, whole. */
export const randomOf = (seed: number): ((limit: number) => number) => {
  let state = seed * 2_654_435_761;
  return (limit) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296) * limit);
  };
};
