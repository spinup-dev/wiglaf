// What the fakes refuse beyond the tests of the packet.
import { expect, it } from 'vitest';
import type { Ref, TaskId } from '../../protocol/src/index.ts';
import { fakeAccess } from './access.ts';
import { fakeChannelAdapter } from './channels.ts';
import { fakeActorDoor, fakeCommandBus } from './commands-actors.ts';
import { fakeDoors } from './doors.ts';
import { fakeNetGuard } from './net-guard.ts';
import { fakeRedactor } from './redactor.ts';
import { AGENT, HAND, sampleActorKey, sampleCaller, sampleTask, USER, USER_B, WS, WS_B } from './samples.ts';
import { fakeScreenChecker } from './screens.ts';
import { fakeVault } from './vault.ts';
import { fakeWorkStore } from './work-store.ts';

const mail = { connectionId: 'c', to: ['k@example.invalid'], cc: [], bcc: [], subject: '', body: '', files: [] };

it('looks at the tool that is carried, and at who may use a command', async () => {
  const bus = fakeCommandBus();
  const agent = sampleCaller({ by: { kind: 'agent', id: AGENT }, via: 'turn' });
  const carried = await bus.run(agent, 'tools.invoke', { name: 'mail.send', args: mail }, 'key-1');
  expect(carried.kind).toBe('waiting');
  expect(await bus.run(agent, 'today.get', {}, 'key-2')).toEqual({ kind: 'failed', error: { code: 'NOT_ALLOWED' } });
  const yes = { type: 'decide_approval', decision: 'approve', argsHash: '', idempotencyKey: 'key-3' } as const;
  const approvalId = carried.kind === 'waiting' ? carried.approvalId : ('' as never);
  const said = await fakeActorDoor().send(sampleActorKey(), agent, { ...yes, approvalId });
  expect(said).toMatchObject({ error: { code: 'NOT_ALLOWED' } });
});

it('shuts someone out of the bus and the session of the same bag', async () => {
  const { access, bus, sessions } = fakeDoors();
  expect((await bus.run(sampleCaller(), 'tasks.list', {}, 'key-1')).kind).toBe('done');
  await access.shut(WS, USER);
  expect(await bus.run(sampleCaller(), 'tasks.list', {}, 'key-2')).toMatchObject({ error: { code: 'NOT_ALLOWED' } });
  expect(await sessions.caller(new Request('https://app.example.invalid/'), WS_B)).toMatchObject({ ok: false });
});

it('covers the picture for everyone but the one in control', async () => {
  const { control, pictures } = fakeDoors();
  await control.ask(HAND, 'login');
  await control.take(HAND, USER);
  const look = async (user: typeof USER) => {
    for await (const frame of pictures.watch(HAND, user, 640, new AbortController().signal)) return frame.kind;
    return 'nothing';
  };
  expect([await look(USER), await look(USER_B)]).toEqual(['picture', 'covered']);
});

it("knows whose a thing is when it's told, and the switch for tools", async () => {
  const ref: Ref = 'item://docs/doc/1';
  const access = fakeAccess({ owners: { [ref]: WS_B }, membersMayAddTools: true });
  expect(await access.require(sampleCaller(), 'use', ref)).toMatchObject({ error: { code: 'NOT_FOUND' } });
  expect((await access.require(sampleCaller({ role: 'member' }), 'add_tools')).ok).toBe(true);
  expect((await fakeAccess().require(sampleCaller({ role: 'member' }), 'add_tools')).ok).toBe(false);
});

it.each([
  'http://2130706433/',
  'http://0x7f.1/',
  'http://[::ffff:10.0.0.1]/',
  'http://[64:ff9b::a9fe:a9fe]/',
  'http://[fd00::1]/',
  'http://localhost:3000/',
  'http://metadata.google.internal/',
  'http://172.31.0.1/',
])('does not call %s', async (url) => {
  expect(await fakeNetGuard().fetch(url)).toMatchObject({ error: { code: 'SSRF_BLOCKED' } });
});
it.each(['https://example.com/', 'http://172.32.0.1/', 'https://[2606:4700::1111]/', 'https://example.invalid/'])(
  'calls %s',
  async (url) => {
    expect((await fakeNetGuard().fetch(url)).ok).toBe(true);
  },
);

it('finds cards and government numbers, and leaves an order number alone', async () => {
  const { clean, stream } = fakeRedactor();
  expect(clean('Card 4111 1111 1111 1111, PAN ABCDE1234F').text).toBe('Card [card], PAN [government]');
  expect(clean('Order 4111 1111 1111 1112 of 2027-01-05').found).toEqual([]);
  const pieces = new ReadableStream<string>({
    start: (out) => {
      for (const piece of ['Card 4111 11', '11 1111 1', '111 is ', 'mine']) out.enqueue(piece);
      out.close();
    },
  });
  let whole = '';
  for await (const piece of pieces.pipeThrough(stream())) whole += piece;
  expect(whole).toBe('Card [card] is mine');
});

it('signs in again only what is there, and the same person', async () => {
  const vault = fakeVault();
  const again = 'conn-9' as never;
  const begun = await vault.begin({ ws: WS, userId: USER, provider: 'google', again });
  if (!begun.ok) throw new Error('The sign-in must begin');
  const done = await vault.finish({ provider: 'google', state: begun.value.state, code: 'c' });
  expect(done).toMatchObject({ error: { code: 'NOT_FOUND' } });
});

it('leaves out the part of a screen that is wrong, and says which', () => {
  const screen = {
    ...({
      id: 's',
      catalog: 'parts@1',
      why: 'opened',
      title: 'T',
      queries: {},
      chips: [],
      madeFrom: [],
      picks: {},
    } as const),
    ...({ privacy: 'private_no_train', madeBy: 'model', madeAt: 1, kept: false } as const),
    parts: [
      { id: 'a', size: 'main' as const, body: { part: 'working' as const } },
      { id: 'b', size: 'main' as const, body: { part: 'fireworks' } as never },
    ],
  };
  const checked = fakeScreenChecker().check(screen as never, {} as never);
  expect(checked.faults).toEqual([{ part: 'b', code: 'wrong_type' }]);
  expect(checked.screen?.parts.map(({ id }) => id)).toEqual(['a']);
});

it('tells the engine only about what is in its tables, and the same key once', async () => {
  const store = fakeWorkStore({ rows: { tasks: [sampleTask()] } });
  const steer = { type: 'steer', text: 'Faster', idempotencyKey: 'key-1' } as const;
  const { id: taskId } = sampleTask();
  expect((await store.send({ ...steer, to: { taskId } })).ok).toBe(true);
  expect(await store.send({ ...steer, to: { taskId }, text: 'Slower' })).toMatchObject({
    error: { code: 'KEY_REUSED' },
  });
  const other = { ...steer, to: { taskId: 'task-9' as TaskId }, idempotencyKey: 'key-2' };
  expect(await store.send(other)).toMatchObject({ error: { code: 'NOT_FOUND' } });
  expect((await store.tasks.list({ startedBy: sampleTask().startedBy })).rows).toHaveLength(1);
  expect((await store.tasks.list({ startedBy: { kind: 'agent' } })).rows).toHaveLength(0);
});

it('changes only a message that was sent', async () => {
  const adapter = fakeChannelAdapter();
  expect(await adapter.replace?.('sent-1', {}, 'token')).toMatchObject({ error: { code: 'NOT_FOUND' } });
  expect(await adapter.send({}, '')).toMatchObject({ error: { code: 'NOT_ALLOWED' } });
});
