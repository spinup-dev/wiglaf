// What an actor means for one device or one person reaches nobody else. addressed.ts says how, and computer.ts and wire.ts say why: "While
// someone has control, only they get pictures", and a doc_sync answers the one who asked.
import { setImmediate } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import type { ActorKey, ArtifactId, HandId, ServerEvent, UserId } from '../../../../packages/protocol/src/index.ts';
import { createActorDoor, type Fault } from '../../../../packages/socket/src/index.ts';
import { Actor } from '../actor.ts';
import type { Device } from '../device.ts';
import { nameOf } from '../door.ts';
import { Line } from '../line.ts';
import { ARJUN, CHANNEL, callerOf, MAYA, NOW, World, WS } from '../world.ts';
import { type AskingLine, type Ears, listening, tellOnly } from './addressed.ts';

const handId = 'hand-1' as HandId;
const artifactId = 'artifact-1' as ArtifactId;
const HAND: ActorKey = ['hand', WS, handId];
const DOC: ActorKey = ['doc', WS, artifactId];
const MARK = 'TWF5YXMgYmFuaw==';
const picture = { n: 1, at: NOW, width: 1280, height: 800, data: MARK };
const FRAME: ServerEvent = { type: 'hand_frame', handId, frame: { kind: 'picture', picture } };
const SIGNAL: ServerEvent = { type: 'hand_signal', handId, signal: { kind: 'answer', sdp: MARK } };
const TERMINAL: ServerEvent = { type: 'hand_terminal', handId, tab: 'You', at: 0, text: MARK };
const SYNC: ServerEvent = { type: 'doc_sync', artifactId, state: MARK };
const UPDATE: ServerEvent = { type: 'doc_update', artifactId, update: 'AQI=' };
const ADDRESSED = [FRAME, SIGNAL, TERMINAL, SYNC];
/** It has no key, so nothing comes back for it. */
const ASKS = { type: 'watch_hand', handId, way: 'pictures', width: 800 };

const room = (to: ActorKey): { world: World; ears: Ears } => {
  const world = new World();
  for (const who of [MAYA, ARJUN]) world.lets(who, to);
  return { world, ears: listening(world.actor(to)) };
};
/** The device says something, and the actor learns from which line. */
const askingLine = async (world: World, ears: Ears, device: Device): Promise<AskingLine> => {
  device.line.say(ASKS);
  await world.settle();
  const line = ears.asked.at(-1)?.line;
  expect(line, 'the line that asked, as the actor was told').toBeTypeOf('object');
  return line;
};
const heardOf = (device: Device, ...types: string[]): string[] => device.types().filter((type) => types.includes(type));

/** A door that reports, with Maya's line and Arjun's to one actor. */
const reporting = async (to: ActorKey) => {
  const faults: Fault[] = [];
  const heard: string[] = [];
  const actor = new Actor(
    to,
    () => NOW,
    () => undefined,
  );
  const door = createActorDoor({
    clock: { now: () => NOW },
    timer: { at: () => () => undefined },
    access: { require: async () => ({ ok: true, value: undefined }) },
    actor: () => actor,
    report: (fault) => faults.push(fault),
  });
  const lines = [MAYA, ARJUN].map((who: UserId) => {
    const line = new Line({ now: () => NOW, onFrame: (text) => heard.push(text) });
    const times = { iat: NOW / 1000, exp: NOW / 1000 + 900, jti: `token-${who}` as never };
    door.open(to, callerOf(who), { sub: who, ws: WS, role: 'member', actors: [nameOf(to)], ...times }, line);
    return line;
  });
  const settle = async (): Promise<void> => {
    await setImmediate();
    for (const line of lines) line.arrive();
    await setImmediate();
    for (const line of lines) line.flow();
  };
  await settle();
  for (const line of lines) line.say({ type: 'resume', lastSeq: 0 });
  await settle();
  heard.length = 0;
  return { door, faults, heard, settle };
};

describe('without an addressee', () => {
  it.each([
    ...ADDRESSED.map((event): [string, ServerEvent] => [event.type, event]),
    ['hand_frame that covers', { type: 'hand_frame', handId, frame: { kind: 'covered', by: MAYA, at: NOW } }],
  ] satisfies [string, ServerEvent][])(
    'a %s reaches nobody, and is reported once with nothing of its content',
    async (_, event) => {
      const to = event.type === 'doc_sync' ? DOC : HAND;
      const { door, faults, heard, settle } = await reporting(to);
      door.tell(to, event);
      await settle();
      expect(heard).toEqual([]);
      expect(faults).toHaveLength(1);
      expect(faults[0]).toMatchObject({ actor: nameOf(to) });
      expect(JSON.stringify(faults)).not.toContain(MARK);
    },
  );
});

describe('to one line', () => {
  it.each(ADDRESSED.map((event): [string, ServerEvent] => [event.type, event]))(
    'a %s reaches only that one, also when the same person has another',
    async (type, event) => {
      const to = type === 'doc_sync' ? DOC : HAND;
      const { world, ears } = room(to);
      const laptop = await world.open({ to });
      const others = [await world.open({ to }), await world.open({ to, who: ARJUN })];
      tellOnly(world.door, to, event, { line: await askingLine(world, ears, laptop) });
      await world.quiet();
      expect(laptop.all(event.type)).toEqual([event]);
      expect(others.flatMap((device) => heardOf(device, type))).toEqual([]);
    },
  );

  it('a doc_sync goes to the one who asked, and a doc_update still to everyone', async () => {
    const { world, ears } = room(DOC);
    const [maya, arjun] = [await world.open({ to: DOC }), await world.open({ to: DOC, who: ARJUN })];
    tellOnly(world.door, DOC, SYNC, { line: await askingLine(world, ears, maya) });
    world.actor(DOC).tells(UPDATE);
    await world.quiet();
    expect(heardOf(maya, 'doc_sync', 'doc_update')).toEqual(['doc_sync', 'doc_update']);
    expect(heardOf(arjun, 'doc_sync', 'doc_update')).toEqual(['doc_update']);
  });

  it('that is behind, a doc_sync arrives once and in its place', async () => {
    const { world, ears } = room(DOC);
    const [maya, arjun] = [await world.open({ to: DOC }), await world.open({ to: DOC, who: ARJUN })];
    const line = await askingLine(world, ears, maya);
    maya.line.readAt(0);
    for (let n = 0; n < 70; n += 1) world.actor(DOC).writes('x'.repeat(1024));
    world.actor(DOC).tells(UPDATE);
    tellOnly(world.door, DOC, SYNC, { line });
    world.actor(DOC).tells(UPDATE);
    await world.quiet();
    expect(heardOf(maya, 'doc_sync', 'doc_update')).toEqual([]);
    maya.line.readAt(Number.POSITIVE_INFINITY);
    await world.advance(1000);
    expect(heardOf(maya, 'doc_sync', 'doc_update')).toEqual(['doc_update', 'doc_sync', 'doc_update']);
    expect(maya.textOf()).toBe(world.actor(DOC).textOf());
    expect(heardOf(arjun, 'doc_sync', 'doc_update')).toEqual(['doc_update', 'doc_update']);
  });

  it('that is closed, nothing reaches anybody, also not the same device on its next line', async () => {
    const { world, ears } = room(HAND);
    const [maya, arjun] = [await world.open({ to: HAND }), await world.open({ to: HAND, who: ARJUN })];
    const old = await askingLine(world, ears, maya);
    maya.line.cut();
    maya.comesBack();
    await world.settle();
    for (const event of ADDRESSED) tellOnly(world.door, HAND, event, { line: old });
    await world.quiet();
    expect([...maya.types(), ...arjun.types()]).toEqual(['hello', 'replay_done', 'hello', 'replay_done']);
    expect(await askingLine(world, ears, maya)).not.toBe(old);
  });

  it('of another actor, nothing reaches anybody', async () => {
    const { world, ears } = room(HAND);
    const elsewhere = listening(world.actor(CHANNEL));
    const channel = await world.open({ to: CHANNEL });
    const devices = [channel, await world.open({ to: HAND }), await world.open({ to: HAND, who: ARJUN })];
    const line = await askingLine(world, elsewhere, channel);
    for (const event of ADDRESSED) tellOnly(world.door, HAND, event, { line });
    await world.quiet();
    expect(devices.flatMap((device) => heardOf(device, ...ADDRESSED.map(({ type }) => type)))).toEqual([]);
    expect(ears.asked).toEqual([]);
  });
});

it('to one person: a picture reaches all their lines to this actor, and nobody else’s', async () => {
  const { world } = room(HAND);
  const hers = [await world.open({ to: HAND }), await world.open({ to: HAND })];
  const others = [await world.open({ to: HAND, who: ARJUN }), await world.open({ to: CHANNEL })];
  tellOnly(world.door, HAND, FRAME, { user: MAYA });
  await world.quiet();
  for (const device of hers) expect(device.all('hand_frame')).toEqual([FRAME]);
  expect(others.flatMap((device) => heardOf(device, 'hand_frame'))).toEqual([]);
});

describe('the line that asks', () => {
  it('is the same one in send and in run, another for each device, and says nothing of anybody', async () => {
    const { world, ears } = room(HAND);
    const [laptop, phone] = [await world.open({ to: HAND }), await world.open({ to: HAND })];
    const first = await askingLine(world, ears, laptop);
    laptop.line.say({ type: 'run_command', command: 'computers.get', input: {}, idempotencyKey: 'key-1' });
    await world.settle();
    expect(ears.asked.map(({ type }) => type)).toEqual(['watch_hand', 'run_command']);
    expect(ears.asked[1]?.line).toBe(first);
    expect(await askingLine(world, ears, phone)).not.toBe(first);
    expect(JSON.stringify(first)).toBe('{}');
  });

  // Held before there were lines to name, and has to hold after.
  it('is none when the gateway asks', async () => {
    const { world, ears } = room(HAND);
    await world.door.send(HAND, callerOf(MAYA), { type: 'watch_hand', handId, way: 'pictures', width: 800 });
    await world.door.run(HAND, callerOf(MAYA), 'computers.get', {}, 'key-1');
    expect(ears.asked.map(({ line }) => line)).toEqual([undefined, undefined]);
  });

  it.each<[string, (world: World, device: Device) => unknown]>([
    ['its device goes', (_, device) => device.line.cut()],
    ['its token ends', () => undefined],
    ['its person is taken out', (world) => world.door.drop(MAYA, { code: 'NOT_ALLOWED', detail: 'taken out' })],
  ])('is said to have left once, when %s', async (_, ends) => {
    const { world, ears } = room(HAND);
    const maya = await world.open({ to: HAND, seconds: 5 });
    await world.open({ to: HAND, who: ARJUN });
    const line = await askingLine(world, ears, maya);
    expect(ears.left).toEqual([]);
    await ends(world, maya);
    await world.advance(6000);
    await world.door.drop(MAYA, { code: 'NOT_ALLOWED', detail: 'taken out' });
    await world.settle();
    expect(ears.left).toHaveLength(1);
    expect(ears.left[0]).toBe(line);
  });

  it('is never said to have left when it was never let in', async () => {
    const world = new World();
    const ears = listening(world.actor(HAND));
    const device = await world.open({ to: HAND });
    await world.advance(1000);
    expect(device.line.closed).toMatchObject({ code: 4404 });
    expect(ears.left).toEqual([]);
  });
});
