// @vitest-environment happy-dom
// What useRead shows: the same with the fake client as with the real one.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Device } from '../../client/test/fakes.ts';
import type { CommandAnswer } from '../../protocol/src/index.ts';
import { bare, bothClients, CHANGED, FIND, people, refused } from './both-clients.tsx';

afterEach(cleanup);
describe.each(bothClients(() => new Device()))('%s', (_, open) => {
  const reading = async (first: CommandAnswer | 'never' = people('Kiran')) => {
    const stage = await open();
    stage.answer('contacts.find', first);
    const { result } = renderHook(() => stage.hooks.useRead('contacts.find', FIND), stage);
    await stage.rest();
    const again = async (answer: CommandAnswer | 'never') => {
      stage.answer('contacts.find', answer);
      await act(async () => result.current.again());
      await stage.rest();
      return bare(result.current);
    };
    return { stage, now: () => bare(result.current), again };
  };
  const KIRAN = { value: [{ ref: 'item://contacts/person/Kiran', name: 'Kiran' }] };
  const LINA = { value: [{ ref: 'item://contacts/person/Lina', name: 'Lina' }] };

  it('useRead: keeps what was there while it loads again and through a fault, and drops what is gone', async () => {
    const { now, again } = await reading();
    expect(now()).toEqual({ state: 'ready', ...KIRAN, at: 'number' });
    expect(await again(refused('INTERNAL'))).toEqual({ state: 'failed', error: { code: 'INTERNAL' }, ...KIRAN });
    expect(await again(refused('NOT_FOUND'))).toEqual({ state: 'failed', error: { code: 'NOT_FOUND' } });
    expect(await again(people('Lina'))).toEqual({ state: 'ready', ...LINA, at: 'number' });
    expect(await again(refused('NOT_ALLOWED'))).toEqual({ state: 'not_allowed' });
    expect(await again(refused('INTERNAL'))).toEqual({ state: 'failed', error: { code: 'INTERNAL' } });
    await again(people('Kiran'));
    expect(await again('never')).toEqual({ state: 'loading', ...KIRAN });
  });

  it('useRead: asks again when an event names the block or the item, and for nothing else', async () => {
    const { stage, now } = await reading();
    stage.answer('tasks.get', refused('INTERNAL'));
    const around = renderHook(() => stage.hooks.useRead('contacts.phone', { ref: 'item://tasks/task/1' }), stage);
    const phone = (number: string): CommandAnswer => ({ kind: 'done', output: { number } });
    stage.answer('contacts.phone', phone('1'));
    await act(async () => around.result.current.again());
    await stage.rest();
    stage.answer('contacts.phone', phone('2'));
    await stage.say({ type: 'changed', event: 'usage.changed', ref: 'item://usage/day/1' });
    expect(bare(around.result.current)).toMatchObject({ value: { number: '1' } });
    await stage.say({ type: 'changed', event: 'tasks.changed', ref: 'item://tasks/task/1' });
    expect(bare(around.result.current)).toMatchObject({ value: { number: '2' } });
    expect(now()).toMatchObject(KIRAN);
    await stage.say(CHANGED);
    expect(now()).toMatchObject({ state: 'ready', ...KIRAN });
  });

  it('useRead: asks nothing while it is skipped, and the same words are the same question', async () => {
    const { stage } = await reading();
    const both = () => [
      stage.hooks.useRead('contacts.find', { ...FIND }),
      stage.hooks.useRead('contacts.find', { words: 'lina' }, { skip: true }),
    ];
    const { result } = renderHook(both, stage);
    await stage.rest();
    expect(result.current.map((state) => bare({ ...state }))).toEqual([
      { state: 'ready', ...KIRAN, at: 'number' },
      { state: 'loading' },
    ]);
  });

  it('useRead: shows what was here without a line, and asks for all of it when the line is back', async () => {
    const { stage, now } = await reading();
    await stage.line('offline');
    expect(now()).toEqual({ state: 'offline', ...KIRAN, at: 'number' });
    const other = renderHook(() => stage.hooks.useRead('contacts.find', { words: 'new' }), stage);
    await stage.rest();
    expect(bare(other.result.current)).toEqual({ state: 'offline' });
    stage.answer('contacts.find', people('Lina'));
    await stage.line('online');
    expect(now()).toEqual({ state: 'ready', ...LINA, at: 'number' });
    expect(bare(other.result.current)).toEqual({ state: 'ready', ...LINA, at: 'number' });
  });

  it.each([
    ['NOT_FOUND', { state: 'offline' }],
    ['NOT_ALLOWED', { state: 'not_allowed' }],
    ['INTERNAL', { state: 'offline', ...KIRAN, at: 'number' }],
  ] as const)('useRead: after %s it shows without a line', async (code, shown) => {
    const { stage, now, again } = await reading();
    await again(refused(code));
    await stage.line('offline');
    expect(now()).toEqual(shown);
  });

  it('useRead: a short break changes nothing by itself, and what was asked in it comes afterwards', async () => {
    const { stage, now } = await reading();
    stage.answer('contacts.find', people('Lina'));
    await stage.line('behind');
    expect(now()).toEqual({ state: 'ready', ...KIRAN, at: 'number' });
    const other = renderHook(() => stage.hooks.useRead('contacts.find', { words: 'new' }), stage);
    await stage.rest();
    expect(bare(other.result.current)).toEqual({ state: 'loading' });
    await stage.line('online');
    expect(now()).toEqual({ state: 'ready', ...KIRAN, at: 'number' });
    expect(bare(other.result.current)).toMatchObject({ state: 'ready', ...LINA });
    await stage.say(CHANGED);
    expect(now()).toMatchObject({ state: 'ready', ...LINA });
  });
});
