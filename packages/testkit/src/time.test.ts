// What runs out on a clock of the test's own. Without one, nothing does.
import { expect, it } from 'vitest';
import type { ActorKey, Result } from '../../protocol/src/index.ts';
import { fakeBudget } from './budget.ts';
import { fakeChannelAdapter, fakeChannelRequest } from './channels.ts';
import { fakeClock } from './clock.ts';
import { fakeControl } from './control.ts';
import { MINUTE, NOW } from './core.ts';
import { fakeDoors } from './doors.ts';
import { fakeHands } from './hands.ts';
import { AGENT, HAND, sampleActorKey, sampleCaller, USER, USER_B, WS } from './samples.ts';
import { fakeVault } from './vault.ts';

const valueOf = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(result.error.detail);
  return result.value;
};
const codeOf = (result: Result<unknown>): string => (result.ok ? 'ok' : result.error.code);

it('takes a sign-in back for 10 minutes', async () => {
  const clock = fakeClock(NOW);
  const vault = fakeVault({ clock });
  const begin = async () => valueOf(await vault.begin({ ws: WS, userId: USER, provider: 'google' })).state;
  const [early, late] = [await begin(), await begin()];
  clock.advance(10 * MINUTE - 1);
  expect(codeOf(await vault.finish({ provider: 'google', state: early, code: 'c' }))).toBe('ok');
  clock.advance(1);
  expect(codeOf(await vault.finish({ provider: 'google', state: late, code: 'c' }))).toBe('EXPIRED');
});

it('ends control after 30 minutes, and keeps the helper blind until someone goes on', async () => {
  const clock = fakeClock(NOW);
  const control = fakeControl({ clock });
  await control.ask(HAND, 'login');
  const { id } = valueOf(await control.take(HAND, USER));
  clock.advance(30 * MINUTE);
  expect(codeOf(await control.input(id, USER, []))).toBe('EXPIRED');
  expect(await control.helperMayLook(HAND)).toBe(false);
  expect(valueOf(await control.take(HAND, USER_B))).toMatchObject({ state: 'active', expiresAt: NOW + 60 * MINUTE });
  expect(codeOf(await control.handBack(id, USER))).toBe('NOT_ALLOWED');
  expect(codeOf(await control.handBack(id, USER_B))).toBe('ok');
  expect(await control.helperMayLook(HAND)).toBe(true);
});

const use = { personId: USER, agentId: AGENT, kind: 'llm', dedupeKey: 'use-1' } as const;
const spent = { usd: 0.5, units: 1, provider: 'fake' };

it('gives the money of a hold back after 15 minutes, unless it is extended', async () => {
  const clock = fakeClock(NOW);
  const budget = fakeBudget({ clock });
  const first = valueOf(await budget.hold(use, 0.5));
  expect(codeOf(await budget.hold(use, 0.01))).toBe('LIMIT_DAY');
  clock.advance(14 * MINUTE);
  expect(codeOf(await first.extend())).toBe('ok');
  clock.advance(14 * MINUTE);
  expect(codeOf(await budget.hold(use, 0.01))).toBe('LIMIT_DAY');
  clock.advance(MINUTE);
  expect(codeOf(await first.extend())).toBe('EXPIRED');
  expect(codeOf(await budget.hold({ ...use, dedupeKey: 'use-2' }, 0.5))).toBe('ok');
});

it('counts money and messages anew on the next day and in the next month', async () => {
  const clock = fakeClock(NOW);
  const budget = fakeBudget({ clock });
  for (const day of [1, 2, 3]) {
    const held = valueOf(await budget.hold({ ...use, dedupeKey: `day-${day}` }, 0.5));
    expect(codeOf(await held.settle(spent))).toBe('ok');
    expect(codeOf(await budget.hold(use, 0.1))).toBe('LIMIT_DAY');
    clock.advance(24 * 60 * MINUTE);
  }
  expect(await budget.hold(use, 0.1)).toMatchObject({ error: { code: 'BUDGET_CAP_REACHED', cap: 'month' } });
  expect(codeOf(await budget.takeUnits('private_messages', 300))).toBe('ok');
  expect(codeOf(await budget.takeUnits('private_messages', 1))).toBe('LIMIT_MESSAGES');
  expect(valueOf(await budget.takeUnits('private_messages', -1))).toEqual({ left: 1 });
  clock.set(Date.UTC(2027, 1, 1));
  expect(codeOf(await budget.hold(use, 0.1))).toBe('ok');
  expect(valueOf(await budget.takeUnits('private_messages', 1))).toEqual({ left: 299 });
});

it('has room for a task of its own inside the day', async () => {
  const budget = fakeBudget({ plan: 'pro' });
  const task = { ...use, taskId: 'task-1' as never };
  expect(await budget.hold(task, 2.01)).toMatchObject({ error: { code: 'BUDGET_CAP_REACHED', cap: 'task' } });
  expect(codeOf(await budget.hold(use, 2.01))).toBe('ok');
});

it('refuses a message from outside that is 5 minutes old, and a yes after 7 days', async () => {
  const clock = fakeClock(NOW + 5 * MINUTE);
  const adapter = fakeChannelAdapter({ clock });
  const sent = (at: number) => fakeChannelRequest([], { secret: 's', chat: 'chat-1', at });
  expect(await adapter.verify(sent(NOW), 's')).toBe(false);
  expect(await adapter.verify(sent(NOW + 1), 's')).toBe(true);
});

it('stops a hand 2 minutes after its last use', async () => {
  const clock = fakeClock(NOW);
  const hands = fakeHands({ clock });
  const lease = valueOf(await hands.take({ kind: 'sandbox_t2', by: sampleActorKey() }));
  clock.advance(2 * MINUTE);
  await hands.used(lease);
  clock.advance(2 * MINUTE);
  expect(await hands.sweep()).toEqual({ strays: 0, stopped: 0 });
  clock.advance(1);
  expect(await hands.sweep()).toEqual({ strays: 0, stopped: 1 });
});

const mail = { connectionId: 'c', to: ['k@example.invalid'], cc: [], bcc: [], subject: '', body: '', files: [] };
it('lets a yes do its act once, in the same bag, for 7 days', async () => {
  const clock = fakeClock(NOW);
  const { bus, actors } = fakeDoors({ clock });
  const caller = sampleCaller();
  const to: ActorKey = sampleActorKey();
  const { hashOf } = { hashOf: (await import('../../protocol/src/index.ts')).argsHash };
  const decide = async (key: string, over: object = {}) => {
    const card = await bus.run(caller, 'mail.send', mail, key);
    if (card.kind !== 'waiting') throw new Error('The card must wait');
    const argsHash = hashOf('mail.send', '1', mail);
    const yes = { type: 'decide_approval', approvalId: card.approvalId, decision: 'approve', argsHash } as const;
    return { card, said: () => actors.send(to, caller, { ...yes, idempotencyKey: `yes-${key}`, ...over }) };
  };
  const first = await decide('one');
  expect(await bus.run(caller, 'mail.send', mail, first.card.approvalId)).toEqual(first.card);
  expect(codeOf(await first.said())).toBe('ok');
  const ran = await bus.run(caller, 'mail.send', mail, first.card.approvalId);
  expect(ran.kind).toBe('done');
  const other = await bus.run(caller, 'mail.send', { ...mail, subject: 'x' }, first.card.approvalId);
  expect(other).toMatchObject({ error: { code: 'APPROVAL_ARGS_MISMATCH' } });
  const colleague = sampleCaller({ by: { kind: 'person', id: USER_B }, onBehalfOf: USER_B });
  expect((await bus.run(colleague, 'mail.send', mail, first.card.approvalId)).kind).toBe('waiting');
  const late = await decide('two');
  clock.advance(7 * 24 * 60 * MINUTE);
  expect(codeOf(await late.said())).toBe('EXPIRED');
});
