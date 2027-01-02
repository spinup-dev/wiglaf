// What the tests of the packet leave open: a door that's used wrongly, and an actor that breaks.
import { expect, it } from 'vitest';
import type { ActorKey, AgentId, TurnId, WorkspaceId } from '../../protocol/src/index.ts';
import { portSuites } from '../../testkit/src/index.ts';
import { CALLER, FakeSocket, KB, Stage, TO, USER } from './stage.ts';

const THEIRS: ActorKey = ['agent', 'ws-fake-b' as WorkspaceId, 'agent-fake' as AgentId];

it('keeps what every ActorDoor promises', async () => {
  await portSuites.ActorDoor(() => new Stage().door);
});

it('asks an actor nothing for someone who may not use it, and wakes none', async () => {
  const stage = new Stage();
  const command = {
    type: 'steer',
    to: { turnId: 'turn-1' as TurnId },
    text: 'Hurry',
    idempotencyKey: 'key-1',
  } as const;
  expect(await stage.door.send(THEIRS, CALLER, command)).toMatchObject({ error: { code: 'NOT_FOUND' } });
  expect(await stage.door.run(THEIRS, CALLER, 'tasks.list', {}, 'key-1')).toEqual({
    kind: 'failed',
    error: { code: 'NOT_FOUND' },
  });
  expect(await stage.door.send(TO, CALLER, { ...command, as: 'owner' } as never)).toMatchObject({
    error: { code: 'BAD_INPUT' },
  });
  expect(stage.asked).toEqual([]);
});

it('says so when an actor takes no request, and closes the lines of one that is destroyed', async () => {
  const stage = new Stage();
  const wire = await stage.resumed();
  expect(await stage.door.destroy(TO)).toMatchObject({ ok: true });
  expect(wire.closed).toEqual({ code: 4404, reason: 'NOT_FOUND' });
  Object.assign(stage.actor, { receipt: undefined, destroy: undefined });
  const other = await stage.resumed();
  expect(await stage.door.receipt(TO, {} as never)).toMatchObject({ error: { code: 'INTERNAL' } });
  expect(await stage.door.destroy(TO)).toMatchObject({ error: { code: 'INTERNAL' } });
  expect(other.closed).toBeUndefined();
});

it('never tells everyone what belongs to one line', async () => {
  const stage = new Stage();
  const wire = await stage.resumed();
  const before = wire.heard.length;
  const answer = { kind: 'done', output: 'secret' } as const;
  stage.door.tell(TO, { type: 'command_answer', idempotencyKey: 'key-1', answer });
  stage.door.tell(TO, { type: 'reload_needed' });
  expect(wire.heard).toHaveLength(before);
});

it('ends the line of a device that goes on asking and never reads', async () => {
  const stage = new Stage({ send: async () => ({ ok: true, value: 'x'.repeat(300 * KB) }) });
  const wire = await stage.resumed();
  wire.isReading = false;
  const asks = (n: number) => wire.says({ type: 'abort_turn', turnId: 'turn-1', idempotencyKey: `key-${n}` });
  for (let n = 1; n <= 4; n += 1) await asks(n);
  expect(wire.closed).toBeUndefined();
  await asks(5);
  expect(wire.closed?.code).toBe(1013);
});

it('answers a card that waits, a message it cannot read, and an actor that throws', async () => {
  const needsYes = { code: 'NEEDS_YES', detail: 'row 7', approvalId: 'approval-1' as never } as const;
  const stage = new Stage({
    send: async () => ({ ok: false, error: needsYes }),
    run: async () => {
      throw new TypeError('Maya wrote: hello');
    },
  });
  const wire = await stage.resumed();
  await wire.says({ type: 'abort_turn', turnId: 'turn-1', idempotencyKey: 'key-1' });
  await wire.says({ type: 'from_next_year', idempotencyKey: 'key-2' });
  await wire.says({ type: 'run_command', command: 'tasks.list', input: {}, idempotencyKey: 'key-3' });
  expect(wire.heard.slice(2)).toMatchObject([
    { idempotencyKey: 'key-1', answer: { kind: 'waiting', approvalId: 'approval-1' } },
    { idempotencyKey: 'key-2', answer: { kind: 'failed', error: { code: 'BAD_INPUT' } } },
    { idempotencyKey: 'key-3', answer: { kind: 'failed', error: { code: 'INTERNAL' } } },
  ]);
  expect(stage.faults).toEqual([{ at: 'command', actor: TO.join('/'), traceId: 'trace-1', error: 'TypeError' }]);
});

it('closes a line whose events cannot be read, and each of the others goes on', async () => {
  const stage = new Stage();
  const fine = await stage.resumed();
  const broken = await stage.open();
  stage.actor.events.after = () => Promise.reject(new Error('disk'));
  await broken.says({ type: 'resume', lastSeq: 0 });
  expect(broken.closed).toEqual({ code: 1011, reason: 'INTERNAL' });
  const gone = await stage.open();
  gone.send = () => {
    throw new Error('gone');
  };
  await gone.says({ type: 'abort_turn', turnId: 'turn-1', idempotencyKey: 'key-1' });
  stage.happens();
  expect(fine.heard.at(-1)).toMatchObject({ seq: 1 });
  expect(stage.faults).toMatchObject([{ at: 'reading events' }]);
});

it('says nothing after the token ended, also when the timer is late', async () => {
  const stage = new Stage();
  const wire = await stage.resumed();
  const before = wire.heard.length;
  stage.clock.advance(900_000);
  stage.happens();
  expect(wire.heard).toHaveLength(before);
  expect(wire.closed).toEqual({ code: 4401, reason: 'NOT_SIGNED_IN' });
});

it('takes back what still waits in a socket that can, when access ends', async () => {
  const stage = new Stage();
  const wire = Object.assign(new FakeSocket(), {
    terminate: () => {
      wire.bufferedAmount = 0;
      wire.readyState = 3;
    },
  });
  await stage.open(wire);
  wire.bufferedAmount = 10;
  await stage.door.drop(USER, { code: 'NOT_ALLOWED', detail: 'row 4711' });
  expect({ left: wire.bufferedAmount, state: wire.readyState, closed: wire.closed }).toEqual({ left: 0, state: 3 });
});
