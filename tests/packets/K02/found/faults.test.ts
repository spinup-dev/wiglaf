// What the line does wrong. Over each test stands the rule, and what a person would see of it.
import { setTimeout as wait } from 'node:timers/promises';
import { expect, it } from 'vitest';
import type { ActorKey, ArtifactId, HandId, ServerEvent, TakeoverId } from '../../../../packages/protocol/src/index.ts';
import type { Actor } from '../actor.ts';
import { ARJUN, MAYA, NOW, World, WS } from '../world.ts';
import { RealWorld, until } from './real.ts';

const KB = 1024;
const ARTIFACT = 'artifact-1' as ArtifactId;
const DOC: ActorKey = ['doc', WS, ARTIFACT];
const HAND: ActorKey = ['hand', WS, 'hand-1' as HandId];
/** A phone on an ordinary line, 10 Mbit a second. */
const PHONE = 1250 * KB;

/** A document of which nobody has anything yet. The actor answers each doc_sync with the whole of it, to everyone, since tell() is all it has. */
const openDoc = (bytes: number): { world: World; whole: ServerEvent } => {
  const world = new World();
  world.lets(MAYA, DOC);
  world.lets(ARJUN, DOC);
  const actor = world.actor(DOC);
  const whole: ServerEvent = { type: 'doc_sync', artifactId: ARTIFACT, state: 'A'.repeat(bytes) };
  actor.answers = (command) => {
    if (command.type === 'doc_sync') actor.tells(whole);
    return { ok: true, value: null };
  };
  return { world, whole };
};
const ASKS = { type: 'doc_sync', artifactId: ARTIFACT, state: 'AAA=' };

// wire.ts, doc_sync: "this is what I have". The other side answers with what's missing. And SPEC.md 9, "Writing together".
// The device asks right after its resume. The answer comes while the door still reads the events, is kept for later, is longer than the 64 KB
// that may be kept, and the line is closed. So it goes at each try: a document over 48 KB never opens. A device that waits for replay_done
// before it asks is fine, but no rule tells it to.
it('a document of 100 KB opens', async () => {
  const { world, whole } = openDoc(100 * KB);
  const device = world.opens({ to: DOC, isSilent: true });
  const closes: unknown[] = [];
  for (let time = 0; time < 5 && !device.all('doc_sync').length; time += 1) {
    if (time) device.comesBack();
    await world.settle();
    device.resumes(0);
    device.line.say(ASKS);
    await world.advance(1000);
    if (device.line.closed) closes.push(device.line.closed.code);
  }
  expect(closes, 'the codes its lines were closed with').toEqual([]);
  expect(device.all('doc_sync')).toEqual([whole]);
});

// The same rule, and FIL-4 behind it. Arjun's phone is still reading the document when Maya opens it too. Her answer also goes to him, finds
// him behind, and ends his line in the middle of his own. His phone did nothing wrong, and starts from nothing again.
it('someone else who opens the same document doesn’t end the line of a phone that is still reading it', async () => {
  const { world } = openDoc(300 * KB);
  const arjun = await world.open({ to: DOC, who: ARJUN });
  arjun.line.readAt(PHONE / 10);
  arjun.line.say(ASKS);
  await world.advance(1000);
  const maya = await world.open({ to: DOC });
  maya.line.say(ASKS);
  await world.settle();
  await world.advance(10_000);
  expect(maya.all('doc_sync')).toHaveLength(1);
  expect(arjun.line.closed).toBeUndefined();
  expect(arjun.all('doc_sync').length).toBeGreaterThan(0);
});

// tests/packets/K02/door.ts: "Each message with an idempotencyKey gets a command_answer with that key, on the line that sent it".
// The log of a build is longer than 1 MB. While it's on its way, the next answer finds more than 1 MB waiting, and the line is closed with
// both in it. The client asks again with the same keys, as the door means it to, and the same happens. The page never fills, also on the
// fastest line there is: what waits is what Node hasn't handed on in that moment.
it('a page that reads a long log and two small things gets all three', async () => {
  const world = await new RealWorld().start();
  try {
    const log = { at: 0, text: 'ok  packages/socket\n'.repeat(200_000) };
    world.actor().runs = (command) => ({ kind: 'done', output: command === 'computers.output' ? log : {} });
    const device = await world.device();
    const asked = ['computers.output', 'computers.get', 'tasks.get'] as const;
    for (let time = 0; time < 5 && device.answers.length < asked.length; time += 1) {
      const had = new Set(device.answers.map(({ idempotencyKey }) => idempotencyKey));
      const [breaks, opens] = [device.closes.length, device.opens];
      for (const command of asked.filter((one) => !had.has(one)))
        device.say({ type: 'run_command', command, input: {}, idempotencyKey: command });
      await until(
        () => device.answers.length === asked.length || (device.closes.length > breaks && device.opens > opens),
      );
    }
    expect(device.closes.map(({ code }) => code)).toEqual([]);
    expect(device.answers.map(({ idempotencyKey }) => idempotencyKey).sort()).toEqual([...asked].sort());
  } finally {
    world.stop();
  }
});

// WIR-2: "a 5-second token's socket is gone within 2 seconds of its end". A phone that sleeps answers nothing, so it doesn't answer the
// goodbye either, and a real socket then waits for it: 30 seconds with `ws`. The door says close() once and looks no more, though the socket
// has terminate(). Nothing more is said on it, so nobody learns anything. But it still counts as one of the person's 20.
it('the socket of a phone that sleeps is gone within 2 seconds of its token’s end', async () => {
  const world = await new RealWorld().start();
  try {
    world.seconds = 1;
    const device = await world.device();
    device.comesBack = false;
    device.road.holdStill();
    await wait(1000 + 2000 + 500);
    expect(world.sockets[0]?.readyState).toBe(3);
  } finally {
    world.stop();
  }
});

/** How an actor shows one thing to one person. Today tell() is all it has, and that goes to everyone. When the door gets another way, this is
 *  the one line to change. */
const showsOnlyTo = (actor: Actor, _person: string, event: ServerEvent): void => actor.tells(event);

// contracts/protocol/computer.ts, HandFrame: "While someone has control, only they get pictures. Everyone else gets this, with no picture
// in it." Maya signs in on a helper's computer, and Arjun has the same page open. The actor can't give her the picture and him the cover.
it('the picture goes only to the one who has control', async () => {
  const world = new World();
  world.lets(MAYA, HAND);
  world.lets(ARJUN, HAND);
  const actor = world.actor(HAND);
  const handId = HAND[2] as HandId;
  const [maya, arjun] = [await world.open({ to: HAND }), await world.open({ to: HAND, who: ARJUN })];
  const takeoverId = 'takeover-1' as TakeoverId;
  actor.happens({ type: 'takeover_changed', takeoverId, handId, state: 'active', by: MAYA, expiresAt: NOW + 60_000 });
  const picture = { n: 1, at: NOW, width: 1280, height: 800, data: 'TWF5YSdzIGJhbms=' };
  showsOnlyTo(actor, MAYA, { type: 'hand_frame', handId, frame: { kind: 'picture', picture } });
  await world.quiet();
  expect(maya.all('hand_frame')).toHaveLength(1);
  expect(arjun.all('hand_frame').map(({ frame }) => frame.kind)).not.toContain('picture');
});
