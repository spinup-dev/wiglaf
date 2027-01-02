// Much at once, large things and slow devices, and everything mixed by chance. What held.
import { expect, it } from 'vitest';
import type { ServerEvent, TaskId } from '../../../../packages/protocol/src/index.ts';
import type { Actor, News } from '../actor.ts';
import type { Device } from '../device.ts';
import { AGENT, ARJUN, CHANNEL, randomOf, World } from '../world.ts';

const KB = 1024;
/** What was measured, for LOOK.md. */
const note = (line: string): void => void process.stdout.write(`${line}\n`);
const news = (n: number): News => ({ type: 'task_updated', taskId: `task-${n}` as TaskId, status: 'working' });

it('an event of 5 MB is given once, also to a device that reads slowly, and costs the others nothing', async () => {
  const world = new World();
  const actor = world.actor();
  const [slow, other] = [await world.open(), await world.open()];
  slow.line.readAt(1000 * KB);
  const big: ServerEvent = { type: 'text_restart', messageId: 'x'.repeat(5 * KB * KB) as never, keep: 0 };
  actor.tells(big);
  for (let n = 0; n < 50; n += 1) actor.writes(`w${n} `);
  await world.quiet();
  expect(other.textOf()).toBe(actor.textOf());
  await world.advance(20_000);
  expect(slow.heard.filter((event) => event.type === 'text_restart')).toEqual([big]);
  expect(slow.textOf()).toBe(actor.textOf());
  expect(slow.faults).toEqual([]);
});

it('1,000 devices that never read cost less than 100 MB, however much is written', async () => {
  const world = new World();
  const actor = world.actor();
  const devices = Array.from({ length: 1000 }, () => world.opens({ isQuick: true }));
  await world.settle();
  for (const { line } of devices) line.readAt(0);
  for (let n = 0; n < 200; n += 1) actor.writes('x'.repeat(KB));
  const waiting = devices.reduce((sum, { line }) => sum + line.bufferedAmount, 0);
  const most = Math.max(...devices.map(({ line }) => line.mostWaiting));
  note(`1,000 stalled devices: ${Math.round(waiting / KB / KB)} MB wait in all, ${most} bytes for one`);
  expect(waiting).toBeLessThan(100 * KB * KB);
  for (let n = 0; n < 200; n += 1) actor.writes('x'.repeat(KB));
  expect(devices.reduce((sum, { line }) => sum + line.bufferedAmount, 0)).toBeLessThanOrEqual(waiting);
}, 60_000);

const expectAll = (device: Device, actor: Actor, where: string): void => {
  expect(device.faults, where).toEqual([]);
  expect(device.textOf(), where).toBe(actor.textOf());
  const had = new Set(device.events.map(({ seq }) => seq));
  expect(
    actor.rows.filter(({ seq }) => !had.has(seq)),
    where,
  ).toEqual([]);
};
/** Everyone is back on a good line and has read all there is. */
const rest = async (world: World, devices: readonly Device[]): Promise<void> => {
  // A break that was still to come comes now.
  for (let time = 0; time < 2; time += 1) {
    for (const device of devices) {
      if (device.line.isCut) device.comesBack();
      else device.line.readAt(Number.POSITIVE_INFINITY);
    }
    await world.advance(3000);
  }
};
/** 400 random steps: two people in one channel, and each in and out, slow and fast, cut anywhere, sent back to older places. */
const live = async (seed: number): Promise<void> => {
  const world = new World();
  const random = randomOf(seed);
  const actor = world.actor(CHANNEL);
  world.actor(AGENT).writes('for Maya only');
  const devices = [world.opens({ to: CHANNEL, lastSeq: 0 }), world.opens({ to: CHANNEL, who: ARJUN, lastSeq: 0 })];
  const steps: ((device: Device) => unknown)[] = [
    () => actor.writes('ab '.repeat(random(3000))),
    () => actor.happens(news(random(99))),
    () => actor.startsAgain(random(actor.textOf().length + 1)),
    () => actor.forgets(random(actor.rows.length + 1)),
    (device) => device.line.cutAfter(random(20_000), random(2) === 0),
    (device) => device.line.readAt([KB, 20 * KB, 1000 * KB, Number.POSITIVE_INFINITY][random(4)] ?? KB),
    (device) => device.line.isCut && device.comesBack(),
    () => world.advance(random(600)),
  ];
  for (let n = 0; n < 400; n += 1) {
    const device = devices[random(2)];
    if (device) await steps[random(steps.length)]?.(device);
  }
  await rest(world, devices);
  for (const device of devices) expectAll(device, actor, `seed ${seed}`);
};
it('two people through 60 random evenings end with the same words and every event', async () => {
  for (let seed = 1; seed <= 60; seed += 1) await live(seed);
}, 120_000);
