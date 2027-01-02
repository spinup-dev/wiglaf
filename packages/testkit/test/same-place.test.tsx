// @vitest-environment happy-dom
// What useWire and useConnection say: the same with the fake client as with the real one.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Device } from '../../client/test/fakes.ts';
import type { ServerEvent } from '../../protocol/src/index.ts';
import { bothClients, CHANGED, fateOf, HOME, LANTERN } from './both-clients.tsx';

afterEach(cleanup);
describe.each(bothClients(() => new Device()))('%s', (_, open) => {
  const id = <T,>(text: string) => text as T;
  it('useWire: hears the events it asked for, and with the newest listener', async () => {
    const stage = await open();
    const heard: string[] = [];
    const listen = ({ name }: { name: string }) =>
      stage.hooks.useWire('changed', (event) => heard.push(`${name} ${event.event}`));
    const { rerender, unmount } = renderHook(listen, { ...stage, initialProps: { name: 'old' } });
    rerender({ name: 'new' });
    await stage.say(CHANGED);
    await stage.say({ type: 'screen_ready', screenId: id('s'), why: 'opened' });
    unmount();
    await stage.say(CHANGED);
    expect(heard).toEqual(['new contacts.changed']);
  });

  it('useConnection: says how the line is and where the person is, and refuses what waits when they go elsewhere', async () => {
    const stage = await open();
    const { result } = renderHook(() => stage.hooks.useConnection(), stage);
    const heard: ServerEvent[] = [];
    stage.client.on((event) => heard.push(event));
    const seen: string[] = [result.current.line];
    for (const line of ['behind', 'online', 'offline'] as const) {
      await stage.line(line);
      seen.push(result.current.line);
    }
    expect(seen).toEqual(['online', 'behind', 'online', 'offline']);
    expect(result.current.workspaceId).toBe(LANTERN);
    await act(async () => result.current.switchTo(id('ws-nowhere')));
    expect(heard.filter(({ type }) => type === 'error')).toMatchObject([{ code: 'NOT_FOUND' }]);
    expect(result.current.workspaceId).toBe(LANTERN);
    const waiting = fateOf(result.current.send({ type: 'send_turn', text: 'one' }));
    await act(async () => result.current.switchTo(HOME));
    await stage.rest();
    expect(result.current.workspaceId).toBe(HOME);
    expect(waiting.is).toEqual({ code: 'PROVIDER_DOWN' });
    await stage.line('online');
    expect(stage.went()).toEqual([]);
  });
});
