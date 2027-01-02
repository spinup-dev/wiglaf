// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type {
  ApprovalId,
  CommandId,
  ConnectionId,
  ServerEvent,
  TaskId,
  WorkspaceId,
} from '../../../protocol/src/index.ts';
import { makeLanternWorld } from '../../world/index.ts';
import { fakeClient } from './fake-client.ts';

// The gate builds with Vite before it starts the tests, which leaves NODE_ENV at production for them. That React has no act().
vi.hoisted(() => vi.stubEnv('NODE_ENV', 'test'));
afterEach(cleanup);

const world = makeLanternWorld();
const mail = {
  connectionId: 'connection-1' as ConnectionId,
  to: ['kiran@example.invalid'],
  cc: [],
  bcc: [],
  subject: 'Badges',
  body: '120 badges, please',
  files: [],
};

it('reads the world at once, and again when an event names it', () => {
  const client = fakeClient(world);
  const { result } = renderHook(() => client.useRead('tasks.list', { show: 'now' }));
  if (result.current.state !== 'ready') throw new Error('The tasks must be there');
  const before = result.current.value.rows.length;
  expect(before).toBeGreaterThan(0);
  act(() => client.setWorld({ ...world, tasks: [] }));
  expect(result.current).toMatchObject({ value: { rows: { length: before } } });
  const event = { type: 'task_updated', taskId: 'task-1' as TaskId, status: 'resolved', seq: 1, at: 1 } as const;
  act(() => client.emit(event));
  expect(result.current).toMatchObject({ state: 'ready', value: { rows: [] } });
});

it('shows each state that a page needs', () => {
  const client = fakeClient(world, { line: 'offline' });
  const { result } = renderHook(() => client.useRead('usage.month', {}));
  expect(result.current).toEqual({ state: 'offline', again: expect.any(Function) });
  act(() => client.setLine('online'));
  expect(result.current.state).toBe('ready');
  act(() => client.setLine('offline'));
  expect(result.current).toMatchObject({ state: 'offline', value: world.usage, at: world.workspace.at });
  act(() => client.setLine('behind'));
  act(() => client.answer('usage.month', 'never'));
  expect(result.current).toMatchObject({ state: 'loading', value: world.usage });
  act(() => client.answer('usage.month', { kind: 'failed', error: { code: 'INTERNAL' } }));
  expect(result.current).toMatchObject({ state: 'failed', error: { code: 'INTERNAL' } });
  act(() => client.answer('usage.month', { kind: 'failed', error: { code: 'NOT_ALLOWED' } }));
  expect(result.current.state).toBe('not_allowed');
});

it('refuses what the person may not see, what is not there, and what it has no answer to', async () => {
  const dev = fakeClient(makeLanternWorld({ as: 'Dev' }));
  expect(await dev.read('billing.get', {})).toEqual({ kind: 'failed', error: { code: 'NOT_ALLOWED' } });
  const client = fakeClient(world);
  const missing = await client.read('tasks.get', { taskId: 'task-9' as TaskId });
  expect(missing).toEqual({ kind: 'failed', error: { code: 'NOT_FOUND' } });
  await expect(client.read('blocks.list', {})).rejects.toThrow("client.answer('blocks.list'");
  client.answer('blocks.list', { kind: 'done', output: [] });
  expect(await client.read('blocks.list', {})).toEqual({ kind: 'done', output: [] });
  await client.signOut();
  expect(await client.read('tasks.list', {})).toEqual({ kind: 'failed', error: { code: 'NOT_SIGNED_IN' } });
});

it('asks before an act that leaves, and takes one yes once', async () => {
  const client = fakeClient(world);
  const heard: ServerEvent[] = [];
  client.on((event) => heard.push(event));
  const { result } = renderHook(() => client.useCommand('mail.send'));
  await act(() => result.current.run(mail));
  if (result.current.state !== 'needs_yes') throw new Error('The card must wait');
  const approvalId = result.current.approvalId as ApprovalId;
  const card = await client.read('approvals.get', { approvalId });
  if (card.kind !== 'done') throw new Error('The card must be there');
  expect(card.output).toMatchObject({
    status: 'pending',
    recipients: [{ address: 'kiran@example.invalid', as: 'to' }],
  });
  const yes = { type: 'decide_approval', approvalId, decision: 'approve' } as const;
  await client.send({ ...yes, argsHash: '0'.repeat(64) });
  await client.send({ ...yes, argsHash: card.output.argsHash });
  await client.send({ ...yes, argsHash: card.output.argsHash });
  expect(heard).toMatchObject([
    { type: 'approval_required', approvalId },
    { type: 'error', code: 'APPROVAL_ARGS_MISMATCH' },
    { type: 'approval_closed', status: 'approved' },
    { type: 'error', code: 'APPROVAL_ALREADY_DECIDED' },
  ]);
});

it('lets a change wait for the line and be undone, and never an act that asks', async () => {
  const client = fakeClient(world, { line: 'offline' });
  const { result } = renderHook(() => client.useCommand('tasks.set_done'));
  let pressed: Promise<unknown> = Promise.resolve();
  act(() => {
    pressed = result.current.run({ taskId: 'task-1' as TaskId, done: true });
  });
  expect(result.current.state).toBe('waiting_offline');
  expect(client.sent).toEqual([]);
  expect(await client.run('mail.send', mail)).toMatchObject({ kind: 'failed' });
  await act(async () => {
    client.setLine('online');
    await pressed;
  });
  expect(result.current.state).toBe('done');
  const [first] = client.sent;
  await act(async () => result.current.undo?.());
  expect(result.current.state).toBe('idle');
  const undo = {
    command: 'commands.undo',
    input: { idempotencyKey: first && 'idempotencyKey' in first && first.idempotencyKey },
  };
  expect(client.sent.at(-1)).toMatchObject(undo);
});

it('tells a screen its news, its person and its place', () => {
  const ws = 'ws_second' as WorkspaceId;
  const second = { ...world, workspace: { ...world.workspace, id: ws, name: 'Second' }, tasks: [] };
  const client = fakeClient(world, { others: [second] });
  const words: string[] = [];
  const { result } = renderHook(() => {
    client.useWire('token_delta', (event) => words.push(event.delta));
    return { place: client.useConnection(), tasks: client.useRead('tasks.list', {}) };
  });
  expect(result.current.place.me).toMatchObject({
    name: expect.stringContaining('Meera'),
    workspaces: [{}, { id: ws }],
  });
  act(() => client.emit({ type: 'token_delta', turnId: 't' as never, messageId: 'm' as never, delta: 'Hello' }));
  expect(words).toEqual(['Hello']);
  act(() => result.current.place.switchTo(ws));
  expect(result.current.place.workspaceId).toBe(ws);
  expect(result.current.tasks).toMatchObject({ state: 'ready', value: { rows: [] } });
  result.current.place.open('item://tasks/task/1');
  expect(client.opened).toEqual(['item://tasks/task/1']);
});

it('has an honest way to say that a change needs an answer', async () => {
  const client = fakeClient(world);
  const command: CommandId = 'tasks.start';
  await expect(client.run(command, { taskId: 'task-1' as TaskId })).rejects.toThrow(`client.answer('${command}'`);
});
