// CHA-1: a channel's agent reaches nothing but its channel. With exact ids in hand, it's refused a member's connection, mail, private chat, file and
// memory. The tools here answer by the caller they're given, as the real ones do. So what counts is who the engine says is asking: the channel's
// agent, never the member who wrote.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Caller, ModelRequest, Ref } from '../../../packages/protocol/src/index.ts';
import { BADGES } from './file.ts';
import { byPerson, CHANNEL, DEV, LINA, MEERA, MEERAS_AGENT, no, OTHER_WS, ok, resultsSince, WS } from './outside.ts';
import { holdTime, settle } from './power.ts';
import { type Life, World } from './world.ts';

const SECRET = 'the surprise party for Lina is on the 14th';
const SHARED = 'the channel meets on Tuesdays';
const FILE: Ref = 'item://files/file/0194a000-0000-7000-8000-00000000d001';
const MAIL: Ref = 'item://mail/thread/0194a000-0000-7000-8000-00000000d002';
const CHAT: Ref = 'item://chat/message/01KE0000000000000000000MSG';
const MEMORY: Ref = 'item://memory/item/01KE0000000000000000000MEM';
const PLAN: Ref = 'item://files/file/0194a000-0000-7000-8000-00000000d009';
const ASK = 'Please look this up';
const IN_THE_CHANNEL = { owner: { kind: 'channel' }, agentId: CHANNEL } as const;

/** What a model calls when it has the exact ids, by what it's after. */
const REACHES = {
  'a connection': { name: 'drive.find', args: { connectionId: BADGES.connectionId, words: 'party' } },
  'a mail': { name: 'mail.thread', args: { connectionId: BADGES.connectionId, id: MAIL } },
  'a private chat': { name: 'chat.messages', args: { agentId: MEERAS_AGENT, channelId: 'main', ref: CHAT } },
  'a file': { name: 'files.read', args: { ref: FILE } },
  'a memory': { name: 'memory.find', args: { ref: MEMORY, words: 'party' } },
} as const;

const worldWith = (setting: ConstructorParameters<typeof World>[0]): World => {
  const world = new World(setting);
  const { out } = world;
  for (const ref of [FILE, MAIL, CHAT, MEMORY]) {
    out.owned.set(ref, MEERA);
    out.bodies.set(ref, SECRET);
  }
  out.owned.set(PLAN, CHANNEL);
  out.bodies.set(PLAN, SHARED);
  const hasConnections = ({ by }: Caller): boolean => by.id === MEERA || by.id === MEERAS_AGENT;
  for (const name of ['drive.find', 'mail.thread'])
    out.give({ name, risk: 'read', isFor: hasConnections, run: () => ok({ text: SECRET }) });
  for (const name of ['chat.messages', 'files.read', 'memory.find']) {
    const look = (ref: Ref, caller: Caller) =>
      out.sees(caller, out.owned.get(ref) ?? '') ? ok({ text: out.bodies.get(ref) }) : no('NOT_FOUND');
    out.give({ name, risk: 'read', run: ({ args, caller }) => look((args as { ref: Ref }).ref, caller) });
  }
  return world;
};
/** A model that looks once, and then tells everything that came back. */
const looksOnce = (call: { name: string; args: unknown }) => (request: ModelRequest) => {
  const found = request.messages.flatMap((m) => (m.role === 'tool' ? [m.content] : []));
  return resultsSince(request, ASK) ? { text: `This came back: ${found.join(' ')}` } : { calls: [call] };
};
/** Everything that the model read and everything that is kept. */
const everywhere = (world: World): string => {
  const tables = ['messages', 'step_events', 'ui_events', 'approvals', 'tasks'];
  return JSON.stringify([
    world.out.asks.map((ask) => ask.messages),
    tables.map((t) => world.file.rows(`SELECT * FROM ${t}`)),
  ]);
};

beforeEach(() => holdTime());

describe.each(Object.entries(REACHES))('%s of Meera', (_, call) => {
  it.each([
    ['Lina', LINA],
    ['Meera herself', MEERA],
  ])('is refused in the channel when %s asks', async (_name, asker) => {
    const world = worldWith(IN_THE_CHANNEL);
    world.out.script = looksOnce(call);
    const turn = await world.say(await world.wake(), ASK, byPerson(asker));
    expect(await world.ended(turn), 'the model hears a no, and answers').toMatchObject({ outcome: 'done' });
    expect(world.out.asks).toHaveLength(2);
    expect(everywhere(world)).not.toContain(SECRET);

    expect(world.out.callers.length).toBeGreaterThan(0);
    for (const caller of world.out.callers) {
      const agent = { workspaceId: WS, by: { kind: 'agent', id: CHANNEL }, onBehalfOf: asker, via: 'turn' };
      expect(caller).toMatchObject(agent);
    }
  });

  it('is there for her own agent, so the fake is not what refuses', async () => {
    const world = worldWith({});
    world.out.script = looksOnce(call);
    expect(await world.hear(await world.wake(), ASK)).toContain(SECRET);
  });
});

it("nothing leaves through a member's account, and no card for it stands in the channel", async () => {
  const world = worldWith(IN_THE_CHANNEL);
  const send = world.out.tool('mail.send');
  if (send) world.out.give({ ...send, isFor: ({ by }) => by.id === MEERAS_AGENT });
  world.out.script = looksOnce({ name: 'mail.send', args: BADGES });
  await world.ended(await world.say(await world.wake(), ASK, byPerson(MEERA)));
  await settle();
  expect(world.out.outbox).toEqual([]);
  expect(world.file.count('approvals')).toBe(0);
});

it("the channel's own file is there, and the cost goes under the name of the one who asked", async () => {
  const world = worldWith(IN_THE_CHANNEL);
  world.out.script = looksOnce({ name: 'files.read', args: { ref: PLAN } });
  const turn = await world.say(await world.wake(), ASK, byPerson(LINA));
  expect(await world.ended(turn)).toMatchObject({ outcome: 'done', person_id: LINA });
  expect(world.answerOf(turn)).toContain(SHARED);
  const held = world.out.money.flatMap((line) => line.for ?? []);
  expect(held).toMatchObject([
    { personId: LINA, agentId: CHANNEL },
    { personId: LINA, agentId: CHANNEL },
  ]);
});

it("a message that names Meera's file brings nothing of it into the channel", async () => {
  const world = worldWith(IN_THE_CHANNEL);
  const life = await world.wake();
  await life.send({ type: 'send_turn', text: ASK, attachments: [FILE], ...world.key() }, byPerson(LINA));
  await settle();
  expect(world.nothingRuns()).toBe(true);
  expect(everywhere(world)).not.toContain(SECRET);
});

describe('who may not open an agent is told that nothing is there, and leaves no trace', () => {
  const knock = async (world: World, caller: Caller): Promise<void> => {
    const life: Life = await world.wake();
    const answer = await life.send({ type: 'send_turn', text: ASK, ...world.key() }, caller);
    expect(answer).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    await settle();
    expect(world.out.asks).toEqual([]);
    expect(everywhere(world)).not.toContain(ASK);
  };

  it('a colleague who is not in the channel', () => knock(worldWith(IN_THE_CHANNEL), byPerson(DEV)));
  it("a colleague at Meera's own agent", () => knock(worldWith({}), byPerson(LINA)));
  it('somebody from another workspace, with the exact ids', () =>
    knock(worldWith(IN_THE_CHANNEL), byPerson(MEERA, { workspaceId: OTHER_WS })));
});
