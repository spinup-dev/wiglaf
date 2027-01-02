// @vitest-environment happy-dom
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { type ReactNode, StrictMode, useEffect } from 'react';
import { afterEach, expect, it } from 'vitest';
import type { CommandAnswer, ReadState, TaskId } from '../../protocol/src/index.ts';
import type { OpenClient } from '../application/types.ts';
import { ClientProvider, createClient, useCommand, useConnection, useRead, useWaiting, useWire } from '../index.ts';
import { Device, DONE, HOME, LANTERN, settle } from './fakes.ts';

afterEach(cleanup);
const FIND = { words: 'kiran' };
const INPUT = { taskId: 'task-1' as TaskId, done: true };
const opened = async () => {
  const device = new Device();
  const made = await createClient(device.needs);
  if (!made.ok) throw new Error(made.error.code);
  await settle();
  const client: OpenClient = made.value;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ClientProvider client={client} signedOut={<p>Nobody</p>}>
      {children}
    </ClientProvider>
  );
  return { device, client, wrapper };
};
const pass = (device: Device, ms: number): Promise<void> => act(() => device.clock.pass(ms));
const fly = (device: Device): Promise<void> =>
  act(async () => {
    device.server.fall();
    device.network.say(false);
    await settle();
  });
const land = async (device: Device): Promise<void> => {
  device.server.isUp = true;
  await act(async () => device.network.say(true));
  await pass(device, 60_000);
};
const readsOf = (device: Device): number =>
  device.server.heard.filter((message) => message.type === 'run_command' && message.command === 'contacts.find').length;
const people = (name: string): CommandAnswer => ({ kind: 'done', output: [{ ref: 'item://contacts/person/1', name }] });
const changed = (seq: number) => ({
  type: 'changed',
  event: 'contacts.changed',
  ref: 'item://contacts/person/1',
  seq,
  at: 1,
});

it('asks once for two parts with the same question, also in strict mode, and again after an event', async () => {
  const { device, client } = await opened();
  device.server.answer = () => people('Kiran');
  const seen: ReadState<unknown>[] = [];
  const Part = () => {
    seen.push(useRead('contacts.find', { ...FIND }));
    return null;
  };
  render(
    <StrictMode>
      <ClientProvider client={client}>
        <Part />
        <Part />
      </ClientProvider>
    </StrictMode>,
  );
  await pass(device, 1000);
  expect(readsOf(device)).toBe(1);
  expect(seen[0]).toMatchObject({ state: 'loading' });
  expect(seen.at(-1)).toMatchObject({ state: 'ready', value: [{ name: 'Kiran' }], at: 1_000_000 });
  // Many at once are one question at once, and one more after it for what came meanwhile.
  await act(async () => {
    for (let seq = 1; seq <= 20; seq += 1) device.server.line.say(changed(seq));
    await settle();
  });
  await pass(device, 1000);
  expect(readsOf(device)).toBeLessThanOrEqual(3);
  expect(seen.at(-1)).toMatchObject({ state: 'ready' });
});

it('keeps what was there through a refusal, and drops what is gone or not theirs', async () => {
  const { device, wrapper } = await opened();
  device.server.answer = () => people('Kiran');
  const { result } = renderHook(() => useRead('contacts.find', FIND), { wrapper });
  await pass(device, 1000);
  const answerWith = async (code: string) => {
    device.server.answer = () => ({ kind: 'failed', error: { code } }) as CommandAnswer;
    act(() => result.current.again());
    await pass(device, 1000);
    return result.current;
  };
  expect(await answerWith('INTERNAL')).toMatchObject({ state: 'failed', value: [{ name: 'Kiran' }] });
  expect(await answerWith('NOT_FOUND')).toEqual({
    state: 'failed',
    error: { code: 'NOT_FOUND' },
    again: result.current.again,
  });
  expect(await answerWith('NOT_ALLOWED')).toEqual({ state: 'not_allowed', again: result.current.again });
  expect(JSON.stringify([...device.store.rows])).not.toContain('Kiran');
});

it('asks nothing while it is skipped', async () => {
  const { device, wrapper } = await opened();
  const { result, rerender } = renderHook(({ skip }) => useRead('contacts.find', FIND, { skip }), {
    wrapper,
    initialProps: { skip: true },
  });
  await pass(device, 1000);
  expect([result.current.state, readsOf(device)]).toEqual(['loading', 0]);
  rerender({ skip: false });
  await pass(device, 1000);
  expect([result.current.state, readsOf(device)]).toEqual(['ready', 1]);
});

it('goes from sending to waiting and back with the line, and can be undone', async () => {
  const { device, client, wrapper } = await opened();
  const both = () => ({ press: useCommand('tasks.set_done'), line: useConnection().line, ...useWaiting() });
  const { result } = renderHook(both, { wrapper });
  device.server.answer = () => 'lost';
  act(() => void result.current.press.run(INPUT));
  expect(result.current.press.state).toBe('sending');
  await act(settle);
  await fly(device);
  expect(result.current).toMatchObject({
    press: { state: 'waiting_offline' },
    line: 'offline',
    waiting: [{ message: { input: INPUT } }],
  });
  device.server.answer = () => DONE;
  await land(device);
  expect(result.current).toMatchObject({ press: { state: 'done' }, waiting: [] });
  expect(client.waiting()).toEqual([]);
  const key = device.server.heard[0]?.idempotencyKey;
  await act(async () => result.current.press.undo?.());
  expect(device.server.heard.at(-1)).toMatchObject({ command: 'commands.undo', input: { idempotencyKey: key } });
  expect(result.current.press.state).toBe('idle');
  expect(result.current.press.undo).toBeUndefined();
});

it('shows the last press, and not what an earlier one gives later', async () => {
  const { device, wrapper } = await opened();
  const answers: ((answer: CommandAnswer) => void)[] = [];
  device.server.answer = () => new Promise((resolve) => answers.push(resolve));
  const { result } = renderHook(() => useCommand('tasks.set_done'), { wrapper });
  for (const done of [true, false])
    await act(async () => {
      void result.current.run({ ...INPUT, done });
      await settle();
    });
  await act(async () => {
    answers[1]?.({ kind: 'failed', error: { code: 'CONFLICT' } });
    await settle();
    answers[0]?.(DONE);
    await settle();
  });
  expect(result.current).toMatchObject({ state: 'failed', error: { code: 'CONFLICT' } });
});

it('starts a page anew in another workspace, and takes it away with the person', async () => {
  const { device, client, wrapper } = await opened();
  let mounted = 0;
  const Page = () => {
    const { workspaceId, me, switchTo } = useConnection();
    useWire('token_delta', () => undefined);
    useEffect(() => {
      mounted += 1;
    }, []);
    return (
      <button type="button" onClick={() => switchTo(HOME)}>
        {`${me.name} ${workspaceId}`}
      </button>
    );
  };
  const { container, getByRole } = render(<Page />, { wrapper });
  expect(container.textContent).toBe(`meera ${LANTERN}`);
  const before = mounted;
  await act(async () => {
    getByRole('button').click();
    await settle();
  });
  expect(container.textContent).toBe(`meera ${HOME}`);
  expect(mounted).toBe(before + 1);
  await act(() => client.signOut());
  expect(container.textContent).toBe('Nobody');
  expect(device.store.rows.size).toBe(0);
});

it('says what is missing when there is no provider', () => {
  expect(() => renderHook(() => useConnection())).toThrow('ClientProvider');
});
