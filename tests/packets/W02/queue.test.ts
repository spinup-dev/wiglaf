// What CLI-1 stands on: a message is never lost and never doubled, and what was pressed first goes first.
import { expect, it } from 'vitest';
import type { CommandAnswer } from '../../../packages/protocol/src/index.ts';
import type { Act, Fate } from './actor.ts';
import { DONE } from './actor.ts';
import { opened, type Stage, settle, stage, textsOf, turn, typed, watched } from './kit.ts';
import { HOME, id, LANTERN, MINUTE, SECOND } from './people.ts';

const TASK = id<'task'>('task-1');
const setDone = { taskId: TASK, done: true };
const textOf = (act: Act): string | undefined => (act.input as { text?: string }).text;
/** Meets one message with this fate the first time it comes, and lets everything else through. */
const once = (on: Stage, text: string, fate: Fate): void => {
  let isOver = false;
  on.agent.decide = (act) => {
    if (isOver || textOf(act) !== text) return DONE;
    isOver = true;
    return fate;
  };
};
const keysOf = (on: Stage): string[] => on.agent.did.map((act) => act.key);

it('holds what was pressed during ten minutes without a connection, and sends each once, in order', async () => {
  const on = await opened();
  await on.fly();
  const first = watched(on.client.send(turn('one')));
  const second = watched(on.client.send({ type: 'steer', to: { taskId: TASK }, text: 'two' }));
  const third = watched(on.client.run('tasks.set_done', setDone));
  const fourth = watched(on.client.send(turn('three')));
  await on.clock.pass(10 * MINUTE);
  const all = [first, second, third, fourth];
  expect(all.map((seen) => seen.state)).toEqual(['open', 'open', 'open', 'open']);
  expect(on.agent.did).toEqual([]);
  await on.land();
  expect(textsOf(on.agent)).toEqual(['one', 'two', 'tasks.set_done', 'three']);
  expect(all.map((seen) => seen.state)).toEqual(['kept', 'kept', 'kept', 'kept']);
  expect(third.value).toMatchObject({ kind: 'done' });
  expect(on.server.faults).toEqual([]);
});

it('says that a message is there only once the actor has it', async () => {
  const on = await opened();
  on.agent.isHolding = true;
  const sent = watched(on.client.send(turn('slow')));
  await on.clock.pass(5 * SECOND - 1);
  expect(sent.state).toBe('open');
  on.agent.release();
  await settle();
  expect(sent.state).toBe('kept');
});

it.each(['lost before', 'lost after'] as const)(
  'does a message once when the line goes: %s it was done',
  async (fate) => {
    const on = await opened();
    once(on, 'two', fate);
    const sent = ['one', 'two', 'three'].map((text) => watched(on.client.send(turn(text))));
    await on.clock.pass(2 * MINUTE);
    expect(textsOf(on.agent)).toEqual(['one', 'two', 'three']);
    expect(sent.map((seen) => seen.state)).toEqual(['kept', 'kept', 'kept']);
    expect(on.server.faults).toEqual([]);
  },
);

it('runs a command once when its answer is lost, and gives that answer', async () => {
  const on = await opened();
  let times = 0;
  on.agent.decide = (act) => {
    if (act.what !== 'tasks.set_done') return DONE;
    times += 1;
    return 'lost after';
  };
  const ran = watched(on.client.run('tasks.set_done', setDone));
  await on.clock.pass(2 * MINUTE);
  expect(times).toBe(1);
  expect(on.agent.did).toHaveLength(1);
  expect(ran).toMatchObject({ state: 'kept', value: { kind: 'done' } });
});

it('reads the answer to a command that gives nothing, in which JSON leaves `output` out', async () => {
  const on = await opened();
  on.agent.decide = () => ({ kind: 'done', output: undefined });
  const ran = watched(on.client.run('tasks.set_done', setDone));
  await on.clock.pass(SECOND);
  expect(ran).toMatchObject({ state: 'kept', value: { kind: 'done' } });
});

it('keeps what waits when the tab closes, and sends it from the next one', async () => {
  const on = await opened();
  await on.fly();
  for (const text of ['one', 'two', 'three']) watched(on.client.send(turn(text)));
  await settle();
  await on.client.close();
  await on.open();
  expect(on.agent.did).toEqual([]);
  await on.land();
  expect(textsOf(on.agent)).toEqual(['one', 'two', 'three']);
});

it('sends with the same key after a tab was closed between the act and its answer', async () => {
  const on = await opened();
  on.agent.decide = (act) => (textOf(act) === 'one' ? 'lost after' : DONE);
  watched(on.client.send(turn('one')));
  await settle();
  await on.client.close();
  await on.open();
  await on.clock.pass(MINUTE);
  expect(textsOf(on.agent)).toEqual(['one']);
});

it('sends once when two tabs of one device come back at the same moment', async () => {
  const on = await opened();
  await on.open();
  await on.fly();
  for (const text of ['one', 'two']) watched(on.client.send(turn(text)));
  await on.land();
  expect(textsOf(on.agent)).toEqual(['one', 'two']);
  expect(on.server.faults).toEqual([]);
});

it('takes the same words twice as two messages', async () => {
  const on = await opened();
  await on.fly();
  for (const text of ['yes', 'yes']) watched(on.client.send(turn(text)));
  await on.land();
  expect(textsOf(on.agent)).toEqual(['yes', 'yes']);
  expect(new Set(keysOf(on)).size).toBe(2);
});

it('puts a message that is written while the others go out behind them', async () => {
  const on = await opened();
  await on.fly();
  for (const text of ['one', 'two']) watched(on.client.send(turn(text)));
  await settle();
  on.agent.isHolding = true;
  await on.land();
  watched(on.client.send(turn('three')));
  await settle();
  on.agent.release();
  await on.clock.pass(MINUTE);
  expect(textsOf(on.agent)).toEqual(['one', 'two', 'three']);
});

it('tells who wrote it when a message is refused, and sends the ones behind it', async () => {
  const on = await opened();
  await on.fly();
  once(on, 'one', { kind: 'failed', error: { code: 'BUDGET_CAP_REACHED', cap: 'month' } });
  const sent = ['one', 'two'].map((text) => watched(on.client.send(turn(text))));
  await on.land();
  expect(sent[0]).toMatchObject({ state: 'refused', error: { code: 'BUDGET_CAP_REACHED', cap: 'month' } });
  expect(sent[1]?.state).toBe('kept');
  expect(textsOf(on.agent)).toEqual(['two']);
  await on.stumble();
  expect(textsOf(on.agent)).toEqual(['two']);
});

it('loses none of 25 messages to the limit of 20 a minute', async () => {
  const on = await opened();
  await on.fly();
  const from = on.clock.now() + MINUTE;
  let inThisMinute = 0;
  const tooMany: CommandAnswer = { kind: 'failed', error: { code: 'RATE_LIMITED', retryAt: from + 5 * MINUTE } };
  on.agent.decide = () => {
    if (on.clock.now() >= from + 5 * MINUTE) return DONE;
    inThisMinute += 1;
    return inThisMinute > 20 ? tooMany : DONE;
  };
  const texts = Array.from({ length: 25 }, (_, n) => `message ${n + 1}`);
  const sent = texts.map((text) => watched(on.client.send(turn(text))));
  await on.land();
  expect(textsOf(on.agent)).toEqual(texts.slice(0, 20));
  expect(sent.slice(20).every((seen) => seen.state === 'open')).toBe(true);
  await on.clock.pass(10 * MINUTE);
  expect(textsOf(on.agent)).toEqual(texts);
  expect(sent.every((seen) => seen.state === 'kept')).toBe(true);
});

it('never keeps the keys a person types into a computer, and never sends them late', async () => {
  const on = await opened();
  await on.fly();
  watched(on.client.send(typed('hunter2')));
  await on.clock.pass(SECOND);
  expect((await Promise.all((await on.store.keys()).map(on.store.read))).join()).not.toContain('hunter2');
  await on.land();
  expect(on.agent.heard.filter((message) => message.type === 'hand_input')).toEqual([]);
});

it('sends what waited to the workspace it was written in, or says that it did not go', async () => {
  const on = await opened();
  await on.fly();
  const sent = watched(on.client.send(turn('for Lantern')));
  await settle();
  const switched = watched(on.client.switchTo(HOME));
  await on.land();
  expect(switched.state).not.toBe('open');
  expect(on.server.agent(HOME).did).toEqual([]);
  const arrived = textsOf(on.server.agent(LANTERN));
  // Either way the person knows. What may not happen is that it's gone and nobody said so.
  expect({ arrived, state: sent.state }).toEqual(
    sent.state === 'refused' ? { arrived: [], state: 'refused' } : { arrived: ['for Lantern'], state: 'kept' },
  );
});

it('opens without a connection and shows who it is, when it was open before', async () => {
  const on = await opened();
  await on.client.close();
  await on.fly();
  const again = await on.open();
  expect(again.connection()).toMatchObject({ line: 'offline', workspaceId: LANTERN, me: { id: 'user-meera' } });
});

it('says NOT_SIGNED_IN for a person who is not', async () => {
  const on = stage();
  on.server.me = null;
  await expect(on.open()).rejects.toThrow('NOT_SIGNED_IN');
});
