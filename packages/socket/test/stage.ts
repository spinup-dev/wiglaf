// One door with one actor behind it, and a socket that the test holds. Everything else comes from the test kit.
import { setImmediate } from 'node:timers/promises';
import type {
  ActorKey,
  ActorToken,
  AgentId,
  Caller,
  MessageId,
  ServerEvent,
  StoredEvent,
  TaskId,
  TurnId,
  UserId,
  WorkspaceId,
} from '../../protocol/src/index.ts';
import { fakeAccess, fakeActorDoor, fakeClock } from '../../testkit/src/index.ts';
import { createActorDoor, type Fault, type LiveActor, type Socket, type Timer, type Writing } from '../src/index.ts';

const WS = 'ws-fake' as WorkspaceId;
export const USER = 'user-fake' as UserId;
export const TO: ActorKey = ['agent', WS, 'agent-fake' as AgentId];
export const CALLER: Caller = {
  workspaceId: WS,
  by: { kind: 'person', id: USER },
  onBehalfOf: USER,
  role: 'owner',
  via: 'web',
  traceId: 'trace-1',
};
export const MESSAGE = 'message-1' as MessageId;
const delta = (text: string): ServerEvent => ({
  type: 'token_delta',
  turnId: 'turn-1' as TurnId,
  messageId: MESSAGE,
  delta: text,
});
export const update = (bytes: number): ServerEvent => ({
  type: 'doc_update',
  artifactId: 'artifact-1' as never,
  update: 'A'.repeat(bytes),
});
export const KB = 1024;

/** A socket whose other side reads only when the test says so. */
export class FakeSocket implements Socket {
  readyState = 1;
  bufferedAmount = 0;
  /** True: what's sent is read at once. */
  isReading = true;
  closed: { code: number | undefined; reason: string | undefined } | undefined;
  readonly heard: ServerEvent[] = [];
  #listen: (event: { data: unknown }) => void = () => undefined;

  send(text: string): void {
    this.heard.push(JSON.parse(text));
    if (!this.isReading) this.bufferedAmount += Buffer.byteLength(text);
  }
  close(code?: number, reason?: string): void {
    this.readyState = 3;
    this.closed = { code, reason };
  }
  addEventListener(type: string, listener: (event: { data: unknown }) => void): void {
    if (type === 'message') this.#listen = listener;
  }
  async says(message: unknown): Promise<void> {
    this.#listen({ data: JSON.stringify(message) });
    await setImmediate();
  }
  readsAll(): void {
    this.bufferedAmount = 0;
    this.isReading = true;
  }
  types(): string[] {
    return this.heard.map(({ type }) => type);
  }
}

class FakeTimer implements Timer {
  readonly #due = new Set<{ when: number; run: () => void }>();

  at(when: number, run: () => void): () => void {
    const one = { when, run };
    this.#due.add(one);
    return () => this.#due.delete(one);
  }
  runUntil(now: number): void {
    for (const one of [...this.#due].filter(({ when }) => when <= now)) {
      this.#due.delete(one);
      one.run();
    }
  }
}

/** What it's asked goes to the test kit's actor. Its rows and its texts are the test's. */
const fakeLiveActor = (rows: readonly StoredEvent[], writing: () => readonly Writing[]): LiveActor => {
  const behind = fakeActorDoor();
  return {
    events: {
      last: async () => rows.length,
      after: async (seq, limit) => rows.filter((row) => row.seq > seq).slice(0, limit),
    },
    writing,
    send: (caller, command) => behind.send(TO, caller, command),
    run: (caller, ...act) => behind.run(TO, caller, ...act),
    request: (ask) => behind.request(TO, ask),
    receipt: (receipt) => behind.receipt(TO, receipt),
    destroy: () => behind.destroy(TO),
  };
};

export class Stage {
  readonly clock = fakeClock(Date.UTC(2027, 0, 5));
  readonly timer = new FakeTimer();
  readonly rows: StoredEvent[] = [];
  readonly faults: Fault[] = [];
  readonly asked: ActorKey[] = [];
  writing: Writing[] = [];
  readonly actor: LiveActor;
  readonly door = createActorDoor({
    clock: this.clock,
    timer: this.timer,
    access: fakeAccess(),
    actor: (key) => {
      this.asked.push(key);
      return this.actor;
    },
    report: (fault) => this.faults.push(fault),
  });

  constructor(actor: Partial<LiveActor> = {}) {
    this.actor = { ...fakeLiveActor(this.rows, () => this.writing), ...actor };
  }
  async open(wire = new FakeSocket()): Promise<FakeSocket> {
    const iat = this.clock.now() / 1000;
    const jti = 'token-1' as ActorToken['jti'];
    const token: ActorToken = { sub: USER, ws: WS, role: 'owner', actors: [TO.join('/')], iat, exp: iat + 900, jti };
    this.door.open(TO, CALLER, token, wire);
    await setImmediate();
    return wire;
  }
  async resumed(lastSeq = this.rows.length): Promise<FakeSocket> {
    const wire = await this.open();
    await wire.says({ type: 'resume', lastSeq });
    return wire;
  }
  happens(times = 1, news: object = { type: 'task_updated', taskId: 'task-1' as TaskId, status: 'working' }): void {
    for (let n = 0; n < times; n += 1) {
      const row = { ...news, seq: this.rows.length + 1, at: this.clock.now() } as StoredEvent;
      this.rows.push(row);
      this.door.tell(TO, row);
    }
  }
  writes(text: string): void {
    const before = this.writing[0]?.body[0];
    const whole = (before?.kind === 'text' ? before.text : '') + text;
    this.writing = [{ messageId: MESSAGE, body: [{ kind: 'text', text: whole }] }];
    this.door.tell(TO, delta(text));
  }
  async passes(ms: number): Promise<void> {
    this.clock.advance(ms);
    this.timer.runUntil(this.clock.now());
    await setImmediate();
  }
}
/** Reads nothing until more waits for it than it may leave. */
export const stall = (stage: Stage, wire: FakeSocket): void => {
  wire.isReading = false;
  for (let n = 0; n < 70; n += 1) stage.writes('x'.repeat(KB));
};
