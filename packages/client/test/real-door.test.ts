// The client on the real door of packages/socket, and not on a fake of it: both ends of wire.ts have to mean the same.
import { expect, it } from 'vitest';
import type {
  ActorKey,
  ActorToken,
  Caller,
  MessageId,
  ServerEvent,
  StoredEvent,
  TaskId,
  TurnId,
} from '../../protocol/src/index.ts';
import { createActorDoor } from '../../socket/src/index.ts';
import { createClient } from '../application/create-client.ts';
import type { Line, LineListener } from '../domain/ports.ts';
import { Device, LANTERN, MEERA, settle } from './fakes.ts';

const AGENT: ActorKey = ['agent', LANTERN, 'agent-of-meera' as never];
const ANSWER = 'message-1' as MessageId;
const TURN = 'turn-1' as TurnId;
const MINUTE = 60_000;
const caller: Caller = {
  workspaceId: LANTERN,
  by: { kind: 'person', id: MEERA.id },
  onBehalfOf: MEERA.id,
  role: 'member',
  via: 'web',
  traceId: 'trace-1',
};

/** The two ends of one WebSocket. What's said arrives a little later, and nothing arrives once it's closed. */
class Wire {
  readyState = 1;
  readonly bufferedAmount = 0;
  readonly #listener: LineListener;
  readonly #onMessage: ((event: { data: unknown }) => void)[] = [];
  readonly #onClose: ((event: object) => void)[] = [];
  constructor(listener: LineListener) {
    this.#listener = listener;
  }
  addEventListener(type: string, listener: (event: never) => void): void {
    if (type === 'message') this.#onMessage.push(listener as (event: { data: unknown }) => void);
    if (type === 'close') this.#onClose.push(listener as (event: object) => void);
  }
  send(text: string): void {
    setImmediate(() => this.readyState === 1 && this.#listener.heard(text));
  }
  close(code = 1000): void {
    if (this.readyState !== 1) return;
    this.readyState = 3;
    for (const listener of this.#onClose) listener({});
    this.#listener.closed(code);
  }
  readonly device: Line = {
    send: (text) =>
      void setImmediate(() => {
        if (this.readyState === 1) for (const listener of this.#onMessage) listener({ data: text });
      }),
    close: () => this.close(),
  };
}

const opened = async () => {
  const device = new Device();
  const rows: StoredEvent[] = [];
  const wires: Wire[] = [];
  const did = new Map<string, string>();
  let text = '';
  const door = createActorDoor({
    clock: device.clock,
    timer: { at: (when: number, run: () => void) => device.clock.after(Math.max(0, when - device.clock.now()), run) },
    access: { require: async () => ({ ok: true, value: undefined }) },
    actor: () => ({
      events: {
        last: async () => rows.length,
        after: async (seq: number, limit: number) => rows.filter((row) => row.seq > seq).slice(0, limit),
      },
      writing: () => (text ? [{ messageId: ANSWER, body: [{ kind: 'text', text }] }] : []),
      send: async (_: Caller, command: { idempotencyKey?: string; text?: string }) => {
        if (command.idempotencyKey) did.set(command.idempotencyKey, command.text ?? '');
        return { ok: true, value: null };
      },
      run: async () => ({ kind: 'done', output: null }),
    }),
  } as never) as unknown as {
    open(to: ActorKey, caller: Caller, token: ActorToken, socket: Wire): unknown;
    tell(actor: ActorKey, event: ServerEvent): void;
  };
  const connect = (_: string, __: readonly string[], listener: LineListener): Line => {
    const wire = new Wire(listener);
    wires.push(wire);
    const iat = device.clock.now() / 1000;
    const names = { sub: MEERA.id, ws: LANTERN, role: 'member' as const, actors: [AGENT.join('/')] };
    door.open(AGENT, caller, { ...names, iat, exp: iat + 900, jti: `token-${wires.length}` as never }, wire);
    return wire.device;
  };
  const made = await createClient({ ...device.needs, connect });
  if (!made.ok) throw new Error(made.error.code);
  const seqs: number[] = [];
  let shown = '';
  made.value.on((event) => {
    if (event.type === 'task_updated') seqs.push(event.seq);
    if (event.type === 'token_delta') shown += event.delta;
    if (event.type === 'message_snapshot')
      shown = event.body.map((part) => (part.kind === 'text' ? part.text : '')).join('');
  });
  await device.clock.pass(MINUTE);
  return {
    device,
    client: made.value,
    seqs,
    did,
    shown: () => shown,
    text: () => text,
    cut: () => wires.at(-1)?.close(1006),
    writes: (delta: string) => {
      text += delta;
      door.tell(AGENT, { type: 'token_delta', turnId: TURN, messageId: ANSWER, delta });
    },
    happens: () => {
      const event = {
        type: 'task_updated',
        taskId: 't' as TaskId,
        status: 'working',
        seq: rows.length + 1,
        at: 1,
      } as const;
      rows.push(event);
      door.tell(AGENT, event);
    },
  };
};

it('loses and doubles nothing over twenty cuts: no word, no event, no message', async () => {
  const on = await opened();
  expect(on.client.connection().line).toBe('online');
  const sent: Promise<void>[] = [];
  for (let n = 0; n < 20; n += 1) {
    on.writes(`piece ${n} `);
    on.happens();
    sent.push(on.client.send({ type: 'send_turn', text: `message ${n}` }));
    if (n % 3 === 0) await settle();
    on.cut();
    on.happens();
    on.writes(`and ${n}, `);
    await on.device.clock.pass(MINUTE);
  }
  await Promise.all(sent);
  expect(on.shown()).toBe(on.text());
  expect(on.seqs).toEqual(Array.from({ length: 40 }, (_, n) => n + 1));
  expect([...on.did.values()]).toEqual(Array.from({ length: 20 }, (_, n) => `message ${n}`));
});

it('comes back by itself when the door closes the line because the token has ended', async () => {
  const on = await opened();
  await on.device.clock.pass(16 * MINUTE);
  on.happens();
  await on.device.clock.pass(MINUTE);
  expect(on.seqs).toEqual([1]);
  expect(on.client.connection().line).toBe('online');
});

it('starts over once when it was more than 500 events behind, and then goes on', async () => {
  const on = await opened();
  const events: string[] = [];
  on.client.on(({ type }) => events.push(type));
  on.cut();
  for (let n = 0; n < 501; n += 1) on.happens();
  await on.device.clock.pass(MINUTE);
  on.happens();
  await on.device.clock.pass(MINUTE);
  expect(events.filter((type) => type === 'reload_needed')).toHaveLength(1);
  expect(on.seqs).toEqual([502]);
});
