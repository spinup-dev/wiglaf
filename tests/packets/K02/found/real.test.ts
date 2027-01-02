// The door over a real WebSocket on localhost, with the WebSocket of Node at the other end. What held stands here.
import { setTimeout as wait } from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TaskId } from '../../../../packages/protocol/src/index.ts';
import { TURN } from '../actor.ts';
import { ANSWER_PIECES, writePiece } from '../long-answer.ts';
import { ARJUN, CHANNEL, MAYA, randomOf } from '../world.ts';
import { RealWorld, until } from './real.ts';

const KB = 1024;
/** What was measured, for LOOK.md. */
const note = (line: string): void => void process.stdout.write(`${line}\n`);
let world: RealWorld;
beforeEach(async () => {
  world = await new RealWorld().start();
});
afterEach(() => world.stop());
const news = (n: number) => ({ type: 'task_updated', taskId: `task-${n}` as TaskId, status: 'working' }) as const;

it('a text is exact after 30 cuts, most of them in the middle of a frame', async () => {
  const actor = world.actor();
  const device = await world.device();
  const random = randomOf(7);
  device.road.breaksAfter = random(3000);
  for (let n = 0; n < 600 || device.closes.length < 30; n += 1) {
    writePiece(actor, n);
    await wait(1);
    if (device.road.breaksAfter <= 0) device.road.breaksAfter = 200 + random(2 * actor.textOf().length + 2000);
  }
  device.road.breaksAfter = Number.POSITIVE_INFINITY;
  await until(() => device.text() === actor.textOf() && device.lastSeq === actor.rows.at(-1)?.seq);
  expect(device.faults).toEqual([]);
  expect(device.events).toEqual(actor.rows);
  expect(device.closes.length).toBeGreaterThanOrEqual(30);
});

it('a device that stops reading is noticed, costs little, holds nobody back, and is exact afterwards', async () => {
  const actor = world.actor();
  const [slow, other] = [await world.device(), await world.device()];
  const socket = world.sockets[0];
  slow.road.holdStill();
  const told: { at: number; length: number }[] = [];
  let most = 0;
  for (let n = 0; n < 4000; n += 1) {
    actor.writes('x'.repeat(KB));
    told.push({ at: Date.now(), length: actor.textOf().length });
    if (n % 100 === 0) actor.happens(news(n));
    most = Math.max(most, socket?.bufferedAmount ?? 0);
    if (n % 4 === 0) await wait(1);
  }
  await until(() => other.text() === actor.textOf());
  let at = 0;
  const late = told.map((one) => {
    while ((other.lengths[at]?.length ?? Number.POSITIVE_INFINITY) < one.length) at += 1;
    return (other.lengths[at]?.at ?? Number.POSITIVE_INFINITY) - one.at;
  });
  note(`4 MB written. Most that waited in Node: ${most} bytes. Latest piece of the other: ${Math.max(...late)} ms`);
  // `bufferedAmount` is true once the two kernels are full, and never grows past the limit and one message.
  expect(most).toBeGreaterThan(60 * KB);
  expect(most).toBeLessThan(70 * KB);
  expect(other.types).not.toContain('message_snapshot');
  slow.road.goOn();
  await until(() => slow.text() === actor.textOf() && slow.events.length === actor.rows.length);
  expect(slow.events).toEqual(actor.rows);
  expect(slow.types).toContain('message_snapshot');
  expect(slow.closes).toEqual([]);
});

it('200 lines at once all have the same answer', async () => {
  const actor = world.actor();
  const devices = await Promise.all(Array.from({ length: 200 }, () => world.device()));
  // This Mac lets 128 wait at the door of a server. Who was turned away there came back before this.
  const before = devices.map((device) => device.closes.length);
  const began = Date.now();
  for (const [n] of ANSWER_PIECES.entries()) writePiece(actor, n);
  const wrote = Date.now() - began;
  await until(() => devices.every((device) => device.text() === actor.textOf()));
  note(`${ANSWER_PIECES.length} pieces to 200 lines: told in ${wrote} ms, all there after ${Date.now() - began} ms`);
  for (const device of devices) expect(device.events).toEqual(actor.rows);
  expect(devices.map((device) => device.closes.length)).toEqual(before);
}, 60_000);

it('an answer of 5 MB comes whole, and the text beside it is exact', async () => {
  const actor = world.actor();
  const output = { text: 'अ'.repeat((5 * KB * KB) / 3) };
  actor.runs = () => ({ kind: 'done', output });
  const device = await world.device();
  device.say({ type: 'run_command', command: 'docs.get', input: {}, idempotencyKey: 'key-1' });
  for (const [n] of ANSWER_PIECES.entries()) {
    writePiece(actor, n);
    if (n % 10 === 0) await wait(1);
  }
  await until(() => device.answers.length === 1 && device.text() === actor.textOf());
  expect(device.answers[0]?.answer).toEqual({ kind: 'done', output });
  expect(device.events).toEqual(actor.rows);
  expect(device.closes).toEqual([]);
});

describe('the end of a line', () => {
  it.each([
    [0, 4401, 'NOT_SIGNED_IN'],
    [20, 1006, ''],
  ])('with %i MB unread, the device hears %i when its token ends', async (megabytes, code, reason) => {
    world.seconds = 1.5;
    const device = await world.device();
    device.comesBack = false;
    if (megabytes) device.road.holdStill();
    const line = 'x'.repeat(megabytes * KB * KB);
    world.actor().tells({ type: 'tool_status', turnId: TURN, tool: 'mail.search', status: 'running', line });
    await wait(1700);
    device.road.goOn();
    await until(() => device.closes.length === 1);
    expect(device.closes[0]).toMatchObject({ code, reason });
  });

  it('after drop(), a person who was taken out gets no new word, and the others go on', async () => {
    const actor = world.actor(CHANNEL);
    const [maya, arjun] = [await world.device(MAYA, CHANNEL), await world.device(ARJUN, CHANNEL)];
    maya.comesBack = false;
    maya.road.holdStill();
    for (let n = 0; n < 1000; n += 1) {
      actor.writes('before '.repeat(150));
      if (n % 20 === 0) await wait(1);
    }
    await world.door.drop(MAYA, { code: 'NOT_ALLOWED', detail: 'taken out' });
    const before = maya.text().length;
    for (let n = 0; n < 100; n += 1) actor.writes('after ');
    await until(() => arjun.text() === actor.textOf());
    maya.road.goOn();
    await until(() => maya.closes.length === 1);
    note(`After drop() the device still read ${maya.text().length - before} letters that the two kernels held`);
    expect(maya.text()).not.toContain('after');
  });
});
