// WIR-2: the actor closes a socket when its token ends or its access does. A 5-second token's socket is gone within 2 seconds of its end.
// And until then, it carries only what its person may see.
import { describe, expect, it } from 'vitest';
import type { ActorKey, ActorToken, AgentId, AppError, TaskId } from '../../../packages/protocol/src/index.ts';
import type { Device } from './device.ts';
import { AGENT, ARJUN, CHANNEL, MAYA, NOW, type OpenOptions, OTHER_WS, World } from './world.ts';

const WITHIN = 2000;
const GONE: AppError = { code: 'NOT_ALLOWED', detail: 'row 4711 of workspace_members was deleted' };
/** An agent of another customer. Its own id is the same as Maya's. */
const THEIRS: ActorKey = ['agent', OTHER_WS, 'agent-maya' as AgentId];
const COMMAND = { type: 'run_command', command: 'tasks.list', input: {}, idempotencyKey: 'key-1' };
const news = { type: 'task_updated', taskId: 'task-1' as TaskId, status: 'working' } as const;

/** One step of a day on which everything happens in every actor. */
const happensEverywhere = (world: World): void => {
  for (const key of [AGENT, CHANNEL, THEIRS]) {
    world.actor(key).happens(news);
    world.actor(key).writes(`for ${key[1]} ${key[2]} `);
  }
};
const expectNothingMore = async (world: World, ...devices: Device[]): Promise<void> => {
  const before = devices.map((device) => device.heard.length);
  happensEverywhere(world);
  await world.advance(WITHIN);
  expect(devices.map((device) => device.heard.length)).toEqual(before);
};
/** Gone, and not one word was said on it. */
const expectRefused = async (world: World, device: Device): Promise<void> => {
  await world.advance(WITHIN);
  happensEverywhere(world);
  device.resumes();
  device.line.say(COMMAND);
  await world.advance(WITHIN);
  expect(device.line.closed, 'the door closed it').toBeDefined();
  expect(device.heard).toEqual([]);
};

describe('WIR-2, when a token ends', () => {
  it.each<[string, OpenOptions, (world: World, device: Device) => void]>([
    ['on which nothing happens', {}, () => {}],
    ['on which a lot happens', {}, happensEverywhere],
    ['whose device talks all the time', {}, (_, device) => device.line.say(COMMAND)],
    ['whose device never said where it was', { isSilent: true }, happensEverywhere],
    ['whose device stopped reading', { rate: 100 }, happensEverywhere],
  ])('a line %s is gone within 2 seconds, and not before', async (_, options, step) => {
    const world = new World();
    const device = await world.open({ seconds: 5, ...options });
    const end = NOW + 5000;
    while (world.clock.now() < end - 100) {
      step(world, device);
      await world.advance(100);
    }
    expect(device.line.closed, 'still open 100 ms before the end').toBeUndefined();
    while (world.clock.now() < end + WITHIN) {
      step(world, device);
      await world.advance(100);
    }
    expect(device.line.closed?.at).toBeGreaterThanOrEqual(end);
    expect(device.line.closed?.at).toBeLessThanOrEqual(end + WITHIN);
    await expectNothingMore(world, device);
  });

  it('only that line goes: the same person has another with a newer token', async () => {
    const world = new World();
    const old = await world.open({ seconds: 5, to: CHANNEL });
    await world.advance(4000);
    const fresh = await world.open({ to: CHANNEL });
    const arjun = await world.open({ to: CHANNEL, who: ARJUN });
    await world.advance(1000 + WITHIN);
    expect(old.line.closed).toBeDefined();
    world.actor(CHANNEL).happens(news);
    await world.quiet();
    for (const device of [fresh, arjun]) {
      expect(device.line.closed).toBeUndefined();
      expect(device.events).toEqual(world.actor(CHANNEL).rows);
    }
    await world.advance(15 * 60 * 1000);
    for (const device of [fresh, arjun]) expect(device.line.closed).toBeDefined();
  });

  it('what a device still sends on a line that ended is not done', async () => {
    const world = new World();
    const device = await world.open({ seconds: 5 });
    await world.advance(5000 + WITHIN);
    expect(device.line.closed).toBeDefined();
    device.line.say(COMMAND);
    await world.quiet();
    expect(world.actor().got).toEqual([]);
  });
});

describe('WIR-2, a line that may not be open', () => {
  const seconds = NOW / 1000;
  it.each<[string, OpenOptions]>([
    ['whose token has ended', { token: { iat: seconds - 900, exp: seconds - 1 } }],
    ['whose token ends now', { token: { iat: seconds - 900, exp: seconds } }],
    ['whose token names another actor', { token: { actors: [CHANNEL.join('/')] } }],
    ['whose token names none', { token: { actors: [] } }],
    ['whose token is for another workspace', { token: { ws: OTHER_WS } }],
    ['whose token is another person’s', { token: { sub: ARJUN } }],
    ['to an agent in this workspace that is someone else’s', { who: ARJUN }],
    ['to another customer’s agent', { to: THEIRS }],
  ] satisfies [string, { token?: Partial<ActorToken> } & OpenOptions][])(
    '%s is closed, and nothing was said on it',
    async (_, options) => {
      const world = new World();
      happensEverywhere(world);
      const device = await world.open(options);
      await expectRefused(world, device);
      for (const key of [AGENT, CHANNEL, THEIRS]) expect(world.actor(key).got).toEqual([]);
    },
  );
});

describe('WIR-2, when access ends', () => {
  it('each line of that person is gone at once, in every actor, and nobody else’s', async () => {
    const world = new World();
    const theirs = [
      await world.open(),
      await world.open({ to: CHANNEL }),
      await world.open({ to: CHANNEL, rate: 100 }),
      await world.open({ to: CHANNEL, isSilent: true }),
    ];
    const arjun = await world.open({ to: CHANNEL, who: ARJUN });
    happensEverywhere(world);
    await world.quiet();

    world.forbids(MAYA, AGENT, CHANNEL);
    await world.door.drop(MAYA, GONE);
    await expectNothingMore(world, ...theirs);
    for (const { line } of theirs) expect(line.closed?.at).toBeLessThanOrEqual(NOW + 199 + WITHIN);
    expect(arjun.line.closed).toBeUndefined();
    expect(arjun.events).toEqual(world.actor(CHANNEL).rows);
    expect(arjun.textOf()).toBe(world.actor(CHANNEL).textOf());

    for (const { line } of theirs) line.say(COMMAND);
    await world.quiet();
    for (const key of [AGENT, CHANNEL]) expect(world.actor(key).got).toEqual([]);
    // What's for the log stays there.
    for (const { line } of theirs) expect(line.closed?.reason).not.toContain('4711');
  });

  it('a token that’s still good opens nothing any more, and still opens what stayed theirs', async () => {
    const world = new World();
    world.lets(MAYA, THEIRS);
    await world.open();
    world.forbids(MAYA, AGENT, CHANNEL);
    await world.door.drop(MAYA, GONE);
    await expectRefused(world, await world.open());
    const other = await world.open({ to: THEIRS, lastSeq: 0 });
    await world.quiet();
    expect(other.line.closed).toBeUndefined();
    expect(other.events).toEqual(world.actor(THEIRS).rows);
  });

  it('in the middle of reading what was missed, nothing of it comes', async () => {
    const world = new World();
    happensEverywhere(world);
    const held = world.actor().holdReads('before');
    const device = await world.open({ lastSeq: 0 });
    expect(held.isAsked, 'the door reads what was missed').toBe(true);
    world.forbids(MAYA, AGENT, CHANNEL);
    await world.door.drop(MAYA, GONE);
    held.letGo();
    await world.advance(WITHIN);
    expect(device.types()).toEqual(['hello']);
    expect(device.line.closed).toBeDefined();
  });

  it('in the middle of opening, the line never opens', async () => {
    const world = new World();
    let answer = (): void => {};
    world.accessWaits = new Promise((resolve) => {
      answer = resolve;
    });
    const device = await world.open();
    await world.door.drop(MAYA, GONE);
    // The answer was on its way, and it's still the old one.
    answer();
    await expectRefused(world, device);
  });
});

describe('WIR-2, what a line carries', () => {
  it('has only what happens in the actor it was opened for', async () => {
    const world = new World();
    world.lets(MAYA, THEIRS);
    const devices = new Map<ActorKey, Device>();
    for (const key of [AGENT, CHANNEL, THEIRS]) devices.set(key, await world.open({ to: key }));
    world.actor(CHANNEL).happens(news);
    happensEverywhere(world);
    await world.quiet();
    for (const [key, device] of devices) {
      expect(device.events).toEqual(world.actor(key).rows);
      expect(device.textOf()).toBe(`for ${key[1]} ${key[2]} `);
    }
  });

  it.each<[string, unknown]>([
    ['a field that wire.ts doesn’t have', { ...COMMAND, as: 'owner' }],
    ['a type that wire.ts doesn’t have', { type: 'become_owner', idempotencyKey: 'key-1' }],
    ['a field that is missing', { type: 'send_turn', text: 'Hello' }],
    ['a list of messages', [COMMAND]],
    ['half a message', JSON.stringify(COMMAND).slice(0, 40)],
    ['bytes', new Uint8Array([0, 255, 1])],
    ['nothing', ''],
  ])('%s never reaches the actor, and nobody else notices', async (_, message) => {
    const world = new World();
    const maya = await world.open({ to: CHANNEL });
    const arjun = await world.open({ to: CHANNEL, who: ARJUN });
    maya.line.say(message);
    await world.quiet();
    expect(world.actor(CHANNEL).got).toEqual([]);
    world.actor(CHANNEL).happens(news);
    await world.quiet();
    expect(arjun.events).toEqual(world.actor(CHANNEL).rows);
    expect(arjun.line.closed).toBeUndefined();
  });
});
