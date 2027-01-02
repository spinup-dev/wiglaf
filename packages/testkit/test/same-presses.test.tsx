// @vitest-environment happy-dom
// What useCommand shows: the same with the fake client as with the real one.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Device } from '../../client/test/fakes.ts';
import type { CommandAnswer } from '../../protocol/src/index.ts';
import { bare, bothClients, CARD, DONE, REMOVE, refused, SET_DONE } from './both-clients.tsx';

afterEach(cleanup);
describe.each(bothClients(() => new Device()))('%s', (_, open) => {
  const pressing = async <C extends 'tasks.set_done' | 'library.remove' | 'commands.undo'>(command: C) => {
    const stage = await open();
    const { result } = renderHook(() => stage.hooks.useCommand(command), stage);
    const press = async (input: object, answer: CommandAnswer | 'never') => {
      stage.answer(command, answer);
      await act(async () => void result.current.run(input as never));
      await stage.rest();
      return bare({ ...result.current });
    };
    const undo = async (answer: CommandAnswer) => {
      stage.answer('commands.undo', answer);
      await act(async () => result.current.undo?.());
      await stage.rest();
      return bare({ ...result.current });
    };
    return { stage, press, undo, now: () => bare({ ...result.current }) };
  };

  it('useCommand: is done, and can be undone once', async () => {
    const { stage, press, undo, now } = await pressing('tasks.set_done');
    expect(now()).toEqual({ state: 'idle' });
    expect(await press(SET_DONE, DONE)).toMatchObject({ state: 'done', undo: 'function' });
    expect(await undo(DONE)).toEqual({ state: 'idle' });
    expect(stage.went()).toEqual(['tasks.set_done', 'commands.undo']);
  });

  it('useCommand: shows an undo that was refused', async () => {
    const { press, undo } = await pressing('tasks.set_done');
    await press(SET_DONE, DONE);
    expect(await undo(refused('CONFLICT'))).toEqual({ state: 'failed', error: { code: 'CONFLICT' } });
  });

  it('useCommand: has no undo of an undo, nor of what failed', async () => {
    const undoing = await pressing('commands.undo');
    expect(await undoing.press({ idempotencyKey: 'key-1' }, DONE)).toEqual({ state: 'done' });
    const { press } = await pressing('tasks.set_done');
    expect(await press(SET_DONE, refused('CONFLICT'))).toEqual({ state: 'failed', error: { code: 'CONFLICT' } });
  });

  it('useCommand: shows the last press, whatever became of the one before', async () => {
    const { press } = await pressing('tasks.set_done');
    expect(await press(SET_DONE, 'never')).toEqual({ state: 'sending' });
    expect(await press({ ...SET_DONE, done: false }, DONE)).toMatchObject({ state: 'done' });
  });

  it('useCommand: a change waits for the line, also when it falls during the press', async () => {
    const { stage, press, now } = await pressing('tasks.set_done');
    await stage.line('offline');
    expect(await press(SET_DONE, DONE)).toEqual({ state: 'waiting_offline' });
    expect(stage.went()).toEqual([]);
    await stage.line('online');
    expect(now()).toMatchObject({ state: 'done' });
    expect(await press(SET_DONE, 'never')).toEqual({ state: 'sending' });
    await stage.line('offline');
    expect(now()).toEqual({ state: 'waiting_offline' });
  });

  it('useCommand: an act that leaves shows its card, and without a line it fails at once and never goes later', async () => {
    const { stage, press, now } = await pressing('library.remove');
    expect(await press(REMOVE, { kind: 'waiting', approvalId: CARD.id })).toEqual({
      state: 'needs_yes',
      approvalId: CARD.id,
    });
    await stage.line('offline');
    const failed = { state: 'failed', error: { code: 'PROVIDER_DOWN' } };
    expect(await press(REMOVE, DONE)).toEqual(failed);
    await stage.line('online');
    expect(now()).toEqual(failed);
    expect(stage.went()).toEqual(['library.remove']);
  });

  it('useCommand: in a short break an act that leaves is on its way, and fails when the line is really gone', async () => {
    const { stage, press, now } = await pressing('library.remove');
    await stage.line('behind');
    expect(await press(REMOVE, { kind: 'waiting', approvalId: CARD.id })).toEqual({ state: 'sending' });
    await stage.line('offline');
    expect(now()).toEqual({ state: 'failed', error: { code: 'PROVIDER_DOWN' } });
    await stage.line('online');
    expect(stage.went()).toEqual([]);
  });
});
