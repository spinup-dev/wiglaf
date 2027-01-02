// What a test of the client without React stands on: a clock that stands still, a device, and the server. Nothing waits for real time.
import type { ClientCommand, Ref, ServerEvent, WorkspaceId } from '../../../packages/protocol/src/index.ts';
import type { Actor } from './actor.ts';
import { type ClientNeeds, type DeviceStore, type OpenClient, openDoor, type Refused } from './built.ts';
import { id, LANTERN, MARK, MINUTE, NINE_TWELVE, SECOND } from './people.ts';
import { Server } from './server.ts';

/** Everything that can go on without the clock goes on. */
export const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 12; turn += 1) await new Promise((go) => setImmediate(go));
};

export class StillClock {
  #now = NINE_TWELVE;
  readonly #waiting = new Set<{ at: number; run: () => void }>();
  readonly now = (): number => this.#now;
  readonly after = (ms: number, run: () => void): (() => void) => {
    const timer = { at: this.#now + Math.max(0, ms), run };
    this.#waiting.add(timer);
    return () => this.#waiting.delete(timer);
  };
  /** Each timer runs at its own moment, and what it sets off is done before the next one. */
  async pass(ms: number): Promise<void> {
    const until = this.#now + ms;
    await settle();
    for (let next = this.#next(until); next; next = this.#next(until)) {
      this.#waiting.delete(next);
      this.#now = Math.max(this.#now, next.at);
      next.run();
      await settle();
    }
    this.#now = until;
  }
  #next(until: number): { at: number; run: () => void } | undefined {
    return [...this.#waiting].filter((timer) => timer.at <= until).sort((a, b) => a.at - b.at)[0];
  }
}

/** A device's storage that a test can look into. */
export class OpenStore implements DeviceStore {
  readonly kept = new Map<string, string>();
  read = async (key: string): Promise<string | null> => this.kept.get(key) ?? null;
  write = async (changes: Readonly<Record<string, string | null>>): Promise<void> => {
    for (const [key, value] of Object.entries(changes))
      if (value === null) this.kept.delete(key);
      else this.kept.set(key, value);
  };
  keys = async (): Promise<readonly string[]> => [...this.kept.keys()];
  clear = async (): Promise<void> => this.kept.clear();
}

export const openDoorWith = async (needs: ClientNeeds): Promise<OpenClient> => {
  const made = await (await openDoor()).createClient(needs);
  if (!made.ok) throw new Error(`createClient() said ${made.error.code}`);
  return made.value;
};

export class Stage {
  readonly clock = new StillClock();
  readonly server = new Server(this.clock.now);
  readonly went: Ref[] = [];
  store: DeviceStore;
  isOnline = true;
  readonly #listeners = new Set<(isOnline: boolean) => void>();
  #keys = 0;
  constructor(store: DeviceStore) {
    this.store = store;
  }

  get agent(): Actor {
    return this.server.agent(LANTERN);
  }
  needs(): ClientNeeds {
    return {
      ask: (asked) => this.server.ask(asked),
      connect: (path, protocols, listener) => this.server.connect(path, protocols, listener),
      store: this.store,
      clock: this.clock,
      network: {
        isOnline: () => this.isOnline,
        listen: (changed) => {
          this.#listeners.add(changed);
          return () => this.#listeners.delete(changed);
        },
      },
      newKey: () => {
        this.#keys += 1;
        return `key-${this.#keys}-of-${this.clock.now()}`;
      },
      open: (ref) => this.went.push(ref),
    };
  }
  /** A tab or an app that opens. */
  async open(): Promise<OpenClient> {
    const client = await openDoorWith(this.needs());
    await settle();
    return client;
  }
  /** Flight mode: the device knows that it has no connection. */
  async fly(): Promise<void> {
    this.isOnline = false;
    this.server.isUp = false;
    this.server.cut();
    for (const listener of this.#listeners) listener(false);
    await settle();
  }
  async land(): Promise<void> {
    this.isOnline = true;
    this.server.isUp = true;
    for (const listener of this.#listeners) listener(true);
    await this.clock.pass(MINUTE);
  }
  /** The line goes, and the device doesn't notice. It comes back by itself. */
  async stumble(): Promise<void> {
    this.server.cut();
    await this.clock.pass(MINUTE);
  }
}

export const stage = (store: DeviceStore = new OpenStore()): Stage => new Stage(store);
/** A stage with the client open and its line up. */
export const opened = async (): Promise<Stage & { client: OpenClient }> => {
  const on = stage();
  const client = await on.open();
  await on.clock.pass(SECOND);
  return Object.assign(on, { client });
};

export const turn = (text: string) => ({ type: 'send_turn', text }) as const;
export const yes = (card: string) =>
  ({
    type: 'decide_approval',
    approvalId: id<'approval'>(card),
    decision: 'approve',
    argsHash: 'a'.repeat(64),
  }) as const;
export const typed = (text: string) =>
  ({ type: 'hand_input', takeoverId: id<'takeover'>('takeover-1'), n: 1, input: [{ kind: 'text', text }] }) as const;
export const PRIVATE_WORDS = `Ask ${MARK} about the badges`;

/** What became of a promise so far. */
export interface Watched {
  state: 'open' | 'kept' | 'refused';
  value?: unknown;
  error?: Refused;
}
export const watched = (promise: Promise<unknown>): Watched => {
  const seen: Watched = { state: 'open' };
  promise.then(
    (value) => Object.assign(seen, { state: 'kept', value }),
    (error) => Object.assign(seen, { state: 'refused', error }),
  );
  return seen;
};
export const textsOf = (actor: Actor): string[] =>
  actor.did.map((act) => (act.input as { text?: string }).text ?? act.what);
export const resumesOf = (actor: Actor): number[] =>
  actor.heard.flatMap((message: ClientCommand) => (message.type === 'resume' ? [message.lastSeq] : []));
/** The seqs of the kept events a listener was told, in the order it was told. */
export const listen = (client: OpenClient): { events: ServerEvent[]; seqs: () => number[] } => {
  const events: ServerEvent[] = [];
  client.on((event) => events.push(event));
  const seqs = () =>
    events.flatMap((event) => ('seq' in event && !['hello', 'replay_done'].includes(event.type) ? [event.seq] : []));
  return { events, seqs };
};
export const inWorkspace = (ws: WorkspaceId): string => `/api/v1/workspaces/${ws}/`;
