// WIR-6: one slow client doesn't slow the agent. A client that reads 1 KB a second is dropped to snapshots, and the others stay under 200 ms.
import { beforeAll, describe, expect, it } from 'vitest';
import type { TaskId } from '../../../packages/protocol/src/index.ts';
import { ANSWER } from './actor.ts';
import type { Device } from './device.ts';
import { World } from './world.ts';

const KB = 1024;
const STEP = 20;
/** Eight minutes of writing, in pieces as small as a model's. That's 2 MB on the line, of which the slow one reads 480 KB meanwhile. So any
 *  sensible limit to what may wait for one client is long passed, also when the door puts a few pieces together. */
const PIECES = 24_000;

interface Told {
  at: number;
  /** How long the answer was with it. */
  length: number;
}
/** How late the latest piece came, in ms. Pieces may come together, so it's the letters that count. */
const latest = (device: Device, told: readonly Told[]): number => {
  let n = 0;
  return told.reduce((most, { at, length }) => {
    while ((device.progress[n]?.length ?? Number.POSITIVE_INFINITY) < length) n += 1;
    return Math.max(most, (device.progress[n]?.at ?? Number.POSITIVE_INFINITY) - at);
  }, 0);
};
const write = async (world: World, pieces: number): Promise<Told[]> => {
  const actor = world.actor();
  const told: Told[] = [];
  for (let n = 0; n < pieces; n += 1) {
    actor.writes(`w${n}. `.padEnd(10, 'ab '));
    told.push({ at: world.clock.now(), length: actor.textOf().length });
    if (n % 400 === 7) actor.happens({ type: 'task_updated', taskId: `task-${n}` as TaskId, status: 'working' });
    await world.advance(STEP);
  }
  return told;
};
/** Until the slow one has read all there was, and the door had time to see that. At most 20 minutes. */
const untilRead = async (world: World, slow: Device): Promise<void> => {
  for (let calm = 0, second = 0; calm < 10 && second < 1200; second += 1) {
    await world.advance(1000);
    calm = slow.line.bufferedAmount === 0 ? calm + 1 : 0;
  }
};

/** A token that outlasts the test: a slow client may need longer than 15 minutes to catch up. */
const LONG = { isQuick: true, seconds: 2 * 60 * 60 };

describe.each([
  ['reads 1 KB a second', KB],
  ['has stopped reading', 0],
])('WIR-6, a client that %s beside four others', (_, rate) => {
  let world: World;
  let slow: Device;
  let others: Device[];
  let told: Told[];
  let door: unknown;

  // It says "not built" in each test, and not once for all of them in a hook.
  beforeAll(async () => {
    try {
      world = new World();
      others = [await world.open(LONG), await world.open(LONG)];
      slow = await world.open({ ...LONG, rate });
      others.push(await world.open(LONG), await world.open(LONG));
      await world.advance(1000);
      told = await write(world, PIECES);
    } catch (error) {
      door = error;
    }
  }, 120_000);
  const built = (): void => {
    if (door) throw door;
  };

  it('each of the others has every piece in less than 200 ms, and no snapshot', () => {
    built();
    for (const device of others) {
      expect(latest(device, told)).toBeLessThan(200);
      expect(device.textOf()).toBe(world.actor().textOf());
      expect(device.events).toEqual(world.actor().rows);
      expect(device.types()).not.toContain('message_snapshot');
      expect(device.faults).toEqual([]);
    }
  });

  it('what waits for the slow one stays far below all that was written, which is some 85 bytes a piece', () => {
    built();
    expect(slow.line.mostWaiting).toBeLessThan(PIECES * 40);
  });

  it('the slow one gets a snapshot in place of the pieces, and its text is exact as soon as it caught up', async () => {
    built();
    slow.line.readAt(rate || 100 * KB);
    await untilRead(world, slow);
    expect(slow.line.bufferedAmount).toBe(0);
    expect(slow.faults).toEqual([]);
    expect(slow.types()).toContain('message_snapshot');
    expect(slow.all('token_delta').length).toBeLessThan(PIECES / 2);
    expect(slow.textOf()).toBe(world.actor().textOf());
    expect(slow.events).toEqual(world.actor().rows);
  }, 60_000);

  it('and it goes on exactly from there, to the end', async () => {
    built();
    slow.line.readAt(100 * KB);
    await write(world, 50);
    await untilRead(world, slow);
    expect(slow.textOf()).toBe(world.actor().textOf());
    world.actor().finishes(ANSWER);
    await untilRead(world, slow);
    expect(slow.events).toEqual(world.actor().rows);
    expect(slow.faults).toEqual([]);
  }, 60_000);
});
