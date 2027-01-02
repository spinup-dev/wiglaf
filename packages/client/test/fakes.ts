// Both sides of the client, small and in memory. Nothing here waits for real time.
import type { ClientCommand, CommandAnswer, Me, ServerEvent, WorkspaceId } from '../../protocol/src/index.ts';
import type {
  Answered,
  Asked,
  ClientNeeds,
  DeviceClock,
  DeviceNetwork,
  DeviceStore,
  Line,
  LineListener,
} from '../domain/ports.ts';

export const LANTERN = 'ws-lantern' as WorkspaceId;
export const HOME = 'ws-home' as WorkspaceId;
const place = (id: WorkspaceId) => ({ id, name: id, type: 'team', role: 'owner' }) as const;
export const personOf = (id: string, ...ids: WorkspaceId[]): Me => ({
  id: id as Me['id'],
  name: id,
  email: `${id}@example.invalid`,
  language: 'en',
  workspaces: ids.map(place),
  mustAgree: [],
});
export const MEERA = personOf('meera', LANTERN, HOME);
export const DONE: CommandAnswer = { kind: 'done', output: null };

/** Everything that needs no clock goes on. */
export const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 10; turn += 1) await new Promise((go) => setImmediate(go));
};

export class FakeDeviceClock implements DeviceClock {
  #now = 1_000_000;
  readonly #timers = new Set<{ at: number; run(): void }>();
  readonly now = (): number => this.#now;
  readonly after = (ms: number, run: () => void): (() => void) => {
    const timer = { at: this.#now + ms, run };
    this.#timers.add(timer);
    return () => this.#timers.delete(timer);
  };
  async pass(ms: number): Promise<void> {
    const until = this.#now + ms;
    await settle();
    for (;;) {
      const [next] = [...this.#timers].filter(({ at }) => at <= until).sort((a, b) => a.at - b.at);
      if (!next) break;
      this.#timers.delete(next);
      this.#now = Math.max(this.#now, next.at);
      next.run();
      await settle();
    }
    this.#now = until;
  }
}

export class FakeDeviceStore implements DeviceStore {
  readonly rows = new Map<string, string>();
  isBroken = false;
  async #do<T>(work: () => T): Promise<T> {
    if (this.isBroken) throw new Error('the device is full');
    return work();
  }
  readonly read = (key: string) => this.#do(() => this.rows.get(key) ?? null);
  readonly keys = () => this.#do(() => [...this.rows.keys()]);
  readonly clear = () => this.#do(() => this.rows.clear());
  readonly write = (changes: Readonly<Record<string, string | null>>) =>
    this.#do(() => {
      for (const [key, value] of Object.entries(changes))
        if (value === null) this.rows.delete(key);
        else this.rows.set(key, value);
    });
}

export class FakeDeviceNetwork implements DeviceNetwork {
  #isOnline = true;
  readonly #listeners = new Set<(isOnline: boolean) => void>();
  readonly isOnline = (): boolean => this.#isOnline;
  readonly listen = (changed: (isOnline: boolean) => void): (() => void) => {
    this.#listeners.add(changed);
    return () => this.#listeners.delete(changed);
  };
  say(isOnline: boolean): void {
    this.#isOnline = isOnline;
    for (const listener of [...this.#listeners]) listener(isOnline);
  }
}

type Keyed = Extract<ClientCommand, { idempotencyKey: string }>;
/** The server's end of one line. */
export class FakeLine implements Line {
  readonly heard: ClientCommand[] = [];
  readonly path: string;
  isOpen = true;
  /** A line that's dead without anyone noticing. */
  isMute = false;
  readonly #server: FakeServer;
  readonly #listener: LineListener;
  constructor(server: FakeServer, path: string, listener: LineListener) {
    this.#server = server;
    this.path = path;
    this.#listener = listener;
  }
  say(event: ServerEvent | object): void {
    if (this.isOpen && !this.isMute) this.#listener.heard(JSON.stringify(event));
  }
  close(): void {
    this.end(1000);
  }
  end(code = 1006): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.#listener.closed(code);
  }
  send(text: string): void {
    const message = JSON.parse(text) as ClientCommand;
    this.heard.push(message);
    if (this.isMute) return;
    if (message.type === 'resume') this.#server.resume(this, message.lastSeq);
    else if ('idempotencyKey' in message) void this.#answer(message);
  }
  async #answer(message: Keyed): Promise<void> {
    const answer = await this.#server.answer(message);
    if (answer === 'lost') this.end();
    else this.say({ type: 'command_answer', idempotencyKey: message.idempotencyKey, answer });
  }
}

export class FakeServer {
  me: Me | null = MEERA;
  isUp = true;
  seq = 0;
  readonly asked: Asked[] = [];
  readonly lines: FakeLine[] = [];
  answer: (message: Keyed) => CommandAnswer | 'lost' | Promise<CommandAnswer | 'lost'> = () => DONE;
  resume: (line: FakeLine, lastSeq: number) => void = (line) => line.say({ type: 'replay_done', seq: this.seq });
  /** Routes that a test answers itself. */
  route: (asked: Asked) => Answered | undefined = () => undefined;
  readonly #clock: DeviceClock;
  constructor(clock: DeviceClock) {
    this.#clock = clock;
  }

  get line(): FakeLine {
    const line = this.lines.at(-1);
    if (!line) throw new Error('No line was ever opened');
    return line;
  }
  readonly ask = async (asked: Asked): Promise<Answered> => {
    if (!this.isUp) throw new TypeError('Failed to fetch');
    this.asked.push(asked);
    const own = this.route(asked);
    if (own) return own;
    if (!this.me) return { status: 401, body: { error: { code: 'NOT_SIGNED_IN' } } };
    if (asked.path === '/api/v1/me') return { status: 200, body: this.me };
    const ws = /workspaces\/([^/]+)\/actor-token$/.exec(asked.path)?.[1];
    const actors = [`agent/${ws}/agent-of-${this.me.id}`];
    return { status: 200, body: { token: 'secret-token', exp: this.#clock.now() + 900_000, actors } };
  };
  readonly connect = (path: string, _: readonly string[], listener: LineListener): Line => {
    const line = new FakeLine(this, path, listener);
    queueMicrotask(() => {
      if (!this.isUp) return line.end();
      this.lines.push(line);
      listener.opened();
      line.say({ type: 'hello', protocol: 1, seq: this.seq });
    });
    return line;
  };
  /** All messages with a key, on every line, in order. */
  get heard(): Keyed[] {
    return this.lines.flatMap(({ heard }) => heard.filter((message) => 'idempotencyKey' in message));
  }
  fall(): void {
    this.isUp = false;
    for (const line of this.lines) line.end();
  }
}

export class Device {
  readonly clock = new FakeDeviceClock();
  readonly store = new FakeDeviceStore();
  readonly network = new FakeDeviceNetwork();
  readonly server = new FakeServer(this.clock);
  #keys = 0;
  readonly needs: ClientNeeds = {
    ask: this.server.ask,
    connect: this.server.connect,
    store: this.store,
    clock: this.clock,
    network: this.network,
    newKey: () => {
      this.#keys += 1;
      return `key-${this.#keys}`;
    },
    open: () => undefined,
  };
}
