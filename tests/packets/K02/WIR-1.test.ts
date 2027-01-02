// WIR-1: no word is lost or doubled. Cut the line at 30 random points of a long answer, and the text is exact each time.
import { describe, expect, it } from 'vitest';
import type { MessageId } from '../../../packages/protocol/src/index.ts';
import type { Actor } from './actor.ts';
import { answers, comingBack } from './coming-back.ts';
import type { Device } from './device.ts';
import { ANSWER_PIECES, writePiece } from './long-answer.ts';
import { randomOf, World } from './world.ts';

const POINTS = Array.from({ length: 30 }, (_, i) => i + 1);
/** Everything that happened, once, in order, and the text as it stands now. */
const expectExact = (device: Device, actor: Actor, where: string): void => {
  expect(device.faults, where).toEqual([]);
  expect(device.events, where).toEqual(actor.rows);
  expect(device.textOf(), where).toBe(actor.textOf());
};

/** Writes the whole answer, and brings the device back a few pieces after its line broke. */
const writeWithOneCut = async (world: World, device: Device, away: number): Promise<number> => {
  const actor = world.actor();
  let left = away;
  for (const [n] of ANSWER_PIECES.entries()) {
    writePiece(actor, n);
    await world.advance(20);
    if (!device.line.isCut) continue;
    if (left > 0) left -= 1;
    else {
      device.comesBack();
      await world.quiet();
      expectExact(device, actor, `back at piece ${n}`);
    }
  }
  return device.line.readBytes;
};

describe('WIR-1, a long answer', () => {
  it('is exact after a cut at any of 30 random points', async () => {
    const whole = new World();
    const bytes = await writeWithOneCut(whole, await whole.open({ lastSeq: 0 }), 0);

    for (const point of POINTS) {
      const random = randomOf(point);
      const world = new World();
      const device = world.opens({ lastSeq: 0 });
      // Every other time the server doesn't hear of it, as when a phone goes into a tunnel.
      device.line.cutAfter(1 + random(bytes - 1), point % 2 === 0);
      const first = device.line;
      await writeWithOneCut(world, device, random(40));
      await world.quiet();
      expect(first.isCut, `point ${point} is on the line`).toBe(true);
      if (device.line.isCut) device.comesBack();
      await world.quiet();
      expectExact(device, world.actor(), `point ${point}`);
      world.actor().finishes();
      await world.quiet();
      expectExact(device, world.actor(), `point ${point}, at the end`);
    }
  });

  it('is exact after 30 cuts in one answer, also in the middle of coming back', async () => {
    const random = randomOf(31);
    const world = new World();
    const actor = world.actor();
    const device = world.opens({ lastSeq: 0 });
    let cuts = 0;
    device.line.cutAfter(random(4000));
    for (let n = 0; cuts < 30; n += 1) {
      writePiece(actor, n);
      await world.advance(20);
      if (!device.line.isCut) continue;
      cuts += 1;
      for (let gone = random(5); gone > 0; gone -= 1) writePiece(actor, n + 0.5);
      // Often too little for the whole snapshot, and sometimes enough to go on for a while.
      const budget = random(2 * Buffer.byteLength(actor.textOf()) + 2000);
      device.comesBack((line) => line.cutAfter(budget, cuts % 2 === 0));
    }
    device.comesBack();
    await world.quiet();
    expectExact(device, actor, 'after 30 cuts');
  });

  it('is exact when the line breaks in the middle of the snapshot, and the text goes on meanwhile', async () => {
    const world = new World();
    const actor = world.actor();
    const device = await world.open({ lastSeq: 0 });
    for (let n = 0; n < 50; n += 1) writePiece(actor, n);
    device.line.cut();
    for (let time = 0; time < 3; time += 1) {
      device.comesBack((line) => line.cutInside('message_snapshot', time === 1));
      await world.quiet();
      expect(device.line.isCut, 'the snapshot came').toBe(true);
      writePiece(actor, 50 + time);
    }
    device.comesBack();
    await world.settle();
    writePiece(actor, 60);
    await world.quiet();
    expectExact(device, actor, 'after three broken snapshots');
  });

  it.each([
    ['before', false],
    ['after', false],
    ['before', true],
  ] as const)(
    'is exact when it goes on while what was missed is being read (the rows of %s, another model takes over: %s)',
    async (sees, isTakenOver) => {
      const world = new World();
      const actor = world.actor();
      for (let n = 0; n < 30; n += 1) writePiece(actor, n);
      const held = actor.holdReads(sees);
      const device = await world.open({ lastSeq: 1 });
      expect(held.isAsked, 'the door reads what was missed').toBe(true);
      for (let n = 30; n < 60; n += 1) writePiece(actor, n);
      if (isTakenOver) actor.startsAgain(200);
      writePiece(actor, 60);
      held.letGo();
      await world.settle();
      writePiece(actor, 61);
      await world.quiet();
      expect(device.faults).toEqual([]);
      expect(device.events).toEqual(actor.rows.slice(1));
      expect(device.textOf()).toBe(actor.textOf());
    },
  );

  it('is exact when another model takes over, on the line and during a break', async () => {
    const world = new World();
    const actor = world.actor();
    const device = await world.open();
    actor.writes('Glasshouse has room for 120, and costs more than we have.');
    actor.startsAgain(27);
    actor.writes(', and ');
    await world.quiet();
    expect(device.textOf()).toBe('Glasshouse has room for 120, and ');
    device.line.cut();
    actor.startsAgain(10);
    actor.writes(' is full.');
    device.comesBack();
    await world.settle();
    actor.startsAgain(13);
    actor.writes('free.');
    await world.quiet();
    expect(device.textOf()).toBe(actor.textOf());
    expect(device.faults).toEqual([]);
  });

  it('is exact for two answers that are written at the same time', async () => {
    const world = new World();
    const actor = world.actor();
    const other = 'message-2' as MessageId;
    const device = await world.open();
    for (let n = 0; n < 40; n += 1) {
      actor.writes(`one ${n} `);
      actor.writes(`two ${n} `, other);
      if (n === 15) device.line.cut();
      if (n === 25) device.comesBack();
      await world.advance(20);
    }
    await world.quiet();
    expect(device.textOf()).toBe(actor.textOf());
    expect(device.textOf(other)).toBe(actor.textOf(other));
    expect(
      device
        .all('message_snapshot')
        .map(({ messageId }) => messageId)
        .sort(),
    ).toEqual(['message-1', other]);
  });

  it('ended while the person was away: they hear that it did, once, and no snapshot says that it goes on', async () => {
    const world = new World();
    const actor = world.actor();
    const device = await world.open({ lastSeq: 0 });
    actor.writes('Three places ');
    await world.quiet();
    device.line.cut();
    actor.writes('have room.');
    actor.finishes();
    device.comesBack();
    await world.quiet();
    expect(device.events).toEqual(actor.rows);
    expect(device.all('message_completed')).toHaveLength(1);
    expect(device.all('message_snapshot').filter(({ state }) => state === 'streaming')).toEqual([]);
    expect(device.all('token_delta')).toEqual([]);
  });
});

comingBack();
answers();
