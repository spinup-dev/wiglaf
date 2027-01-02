import type { Caller, UserId, WorkspaceId } from '@app/protocol';
import { fakeClock } from '@app/testkit';
import { describe, expect, it } from 'vitest';
import { type AtOnce, type Counted, createLimits, type Limits } from './index.ts';
import { Presses } from './presses.ts';
import { Turnstile } from './turnstile.ts';

const MINUTE = 60_000;
const MESSAGES: Counted = 'messages';
const SOCKETS: AtOnce = 'sockets';
const caller = (user: string): Caller => ({
  ...{ workspaceId: 'ws' as WorkspaceId, by: { kind: 'person', id: user as UserId }, onBehalfOf: user as UserId },
  ...{ role: 'member', via: 'web', traceId: 't' },
});

describe('createLimits', () => {
  it('lets one in again for each one that is a minute old, not all at once', async () => {
    const clock = fakeClock();
    const limits: Limits = createLimits({ clock });
    await limits.take(MESSAGES, 'a');
    clock.advance(MINUTE / 2);
    for (let i = 0; i < 19; i++) expect((await limits.take(MESSAGES, 'a')).ok).toBe(true);
    clock.advance(MINUTE / 2);
    expect((await limits.take(MESSAGES, 'a')).ok).toBe(true);
    expect((await limits.take(MESSAGES, 'a')).ok).toBe(false);
  });

  it('says no to one socket more than there may be', async () => {
    expect((await createLimits({ clock: fakeClock() }).fits(SOCKETS, 20)).ok).toBe(false);
  });
});

describe('Presses', () => {
  const open = () => {
    const clock = fakeClock();
    return { clock, presses: new Presses(createLimits({ clock }), clock) };
  };
  const often = async (times: number, press: (i: number) => Promise<{ ok: boolean }>): Promise<number> =>
    (await Promise.all(Array.from({ length: times }, (_, i) => press(i)))).filter(({ ok }) => ok).length;

  it('counts 50 copies as one, and a second person for themselves', async () => {
    const { presses } = open();
    expect(await often(50, () => presses.press(MESSAGES, caller('a'), 'k'))).toBe(50);
    expect(await often(50, (i) => presses.press(MESSAGES, caller('a'), `k${i}`))).toBe(19);
    expect(await often(50, (i) => presses.press(MESSAGES, caller('b'), `k${i}`))).toBe(20);
  });

  it('counts again what came to nothing, so a failing act cannot be tried without end', async () => {
    const { presses } = open();
    const tried = async (): Promise<{ ok: boolean }> => {
      const may = await presses.press(MESSAGES, caller('a'), 'k');
      presses.forget(caller('a'), 'k');
      return may;
    };
    let through = 0;
    for (let i = 0; i < 30; i++) through += (await tried()).ok ? 1 : 0;
    expect(through).toBe(20);
  });
});

describe('Turnstile', () => {
  it('lets so many in at once, all in the end, and one that throws gives its place back', async () => {
    const turnstile = new Turnstile(2);
    let [inside, most] = [0, 0];
    const work = (fails: boolean) => async (): Promise<void> => {
      most = Math.max(most, ++inside);
      await new Promise((done) => setImmediate(done));
      inside--;
      if (fails) throw new Error('no');
    };
    const all = await Promise.allSettled(
      Array.from({ length: 9 }, (_, i) => turnstile.through('a', work(i % 2 === 0))),
    );
    expect([most, inside, all.filter(({ status }) => status === 'fulfilled').length]).toEqual([2, 0, 4]);
  });
});
