// What was tried on the line and held, with a socket in the test's hand and a clock that stands still.
import { describe, expect, it } from 'vitest';
import type { StoredEvent, TaskId } from '../../../../packages/protocol/src/index.ts';
import type { News } from '../actor.ts';
import type { Device } from '../device.ts';
import { ARJUN, CHANNEL, callerOf, MAYA, NOW, World } from '../world.ts';

const KB = 1024;
const GONE = { code: 'NOT_ALLOWED', detail: 'row 4711 was deleted' } as const;
const news = (n: number): News => ({ type: 'task_updated', taskId: `task-${n}` as TaskId, status: 'working' });
const seqsOf = (device: Device): number[] => device.events.map(({ seq }) => seq);
const busy = (world: World, key = CHANNEL): void => {
  for (let n = 1; n <= 20; n += 1) world.actor(key).happens(news(n));
  world.actor(key).writes('Lina’s number is ');
};

/** The moments in the life of a line. Each leaves it there, and gives what lets it go on. */
const moments: [string, (world: World) => Promise<{ device: Device; goOn: () => void }>][] = [
  [
    'while access is being asked',
    async (world) => {
      let goOn = (): void => undefined;
      world.accessWaits = new Promise((resolve) => {
        goOn = resolve;
      });
      const device = await world.open({ to: CHANNEL, lastSeq: 2, seconds: 5 });
      return { device, goOn: () => goOn() };
    },
  ],
  [
    'while the last seq is being read',
    async (world) => {
      let goOn = (): void => undefined;
      const { events } = world.actor(CHANNEL);
      const last = events.last;
      const gate = new Promise<void>((resolve) => {
        goOn = resolve;
      });
      events.last = () => gate.then(last);
      const device = await world.open({ to: CHANNEL, lastSeq: 2, seconds: 5 });
      return { device, goOn: () => goOn() };
    },
  ],
  [
    'while it reads what was missed',
    async (world) => {
      const held = world.actor(CHANNEL).holdReads('after');
      const device = await world.open({ to: CHANNEL, lastSeq: 2, seconds: 5 });
      return { device, goOn: held.letGo };
    },
  ],
  [
    'while it waits behind a slow device',
    async (world) => {
      const device = await world.open({ to: CHANNEL, seconds: 5 });
      device.line.readAt(10);
      for (let n = 0; n < 100; n += 1) world.actor(CHANNEL).writes('x'.repeat(KB));
      await world.settle();
      return { device, goOn: () => device.line.readAt(1000 * KB) };
    },
  ],
];

describe.each(moments)('a line that ends %s', (_, reach) => {
  it('by drop(): nothing more comes, and the other person has everything', async () => {
    const world = new World();
    busy(world);
    const arjun = await world.open({ to: CHANNEL, who: ARJUN, lastSeq: 0 });
    const { device, goOn } = await reach(world);
    await world.door.drop(MAYA, GONE);
    const heard = device.heard.length;
    world.actor(CHANNEL).writes('98200 11223');
    world.actor(CHANNEL).happens(news(99));
    goOn();
    await world.advance(5000);
    expect(device.line.closed).toMatchObject({ code: 4403, reason: 'NOT_ALLOWED' });
    expect(device.heard.slice(heard)).toEqual([]);
    expect(arjun.textOf()).toBe(world.actor(CHANNEL).textOf());
    expect(seqsOf(arjun).at(-1)).toBe(21);
  });

  it('by its token: nothing more comes', async () => {
    const world = new World();
    busy(world);
    const { device, goOn } = await reach(world);
    await world.advance(5000);
    expect(device.line.closed).toMatchObject({ code: 4401 });
    const heard = device.heard.length;
    world.actor(CHANNEL).writes('98200 11223');
    goOn();
    await world.advance(5000);
    expect(device.heard.slice(heard)).toEqual([]);
  });
});

describe('access', () => {
  it('that throws closes the line with no word', async () => {
    const world = new World();
    busy(world);
    world.accessWaits = Promise.reject(new Error('postgres://wiglaf:secret@db'));
    const device = await world.open({ to: CHANNEL });
    expect(device.line.closed).toMatchObject({ code: 1011, reason: 'INTERNAL' });
    expect(device.heard).toEqual([]);
  });

  it('that says no after a long while closes the line, whatever was asked on it meanwhile', async () => {
    const world = new World();
    busy(world);
    let answer = (): void => undefined;
    world.accessWaits = new Promise((resolve) => {
      answer = resolve;
    });
    const device = world.opens({ to: CHANNEL });
    device.resumes(0);
    device.line.say({ type: 'send_turn', text: 'What is her number?', idempotencyKey: 'key-1' });
    await world.settle();
    world.forbids(MAYA, CHANNEL);
    answer();
    await world.advance(1000);
    expect(device.line.closed).toMatchObject({ code: 4404 });
    expect(device.heard).toEqual([]);
    expect(world.actor(CHANNEL).got).toEqual([]);
  });

  it.each([
    ['another person', { ...callerOf(ARJUN) }],
    ['the person’s agent', { ...callerOf(MAYA), by: { kind: 'agent', id: 'agent-maya' as never } as const }],
    ['a person who stands in for her', { ...callerOf(ARJUN), onBehalfOf: MAYA }],
  ])('a caller who is %s gets nothing on her token', async (_, caller) => {
    const world = new World();
    busy(world);
    const { line } = world.opens({ isSilent: true });
    await world.settle();
    line.closed = undefined;
    line.readyState = 1;
    const token = { sub: MAYA, ws: caller.workspaceId, role: 'member', actors: [CHANNEL.join('/')] } as const;
    world.door.open(
      CHANNEL,
      caller,
      { ...token, actors: [...token.actors], iat: NOW / 1000, exp: NOW / 1000 + 900, jti: 'token-9' as never },
      line,
    );
    await world.settle();
    expect(line.closed).toMatchObject({ code: 4401 });
  });
});

describe('what comes, once and in order', () => {
  it.each([
    [-1, [1, 2, 3, 4, 5, 6], 0],
    [-1e9, [1, 2, 3, 4, 5, 6], 0],
    [2.5, [3, 4, 5, 6], 0],
    [1e308, [6], 1],
    [Number.MAX_SAFE_INTEGER, [6], 1],
  ])('after a resume from %d', async (lastSeq, seqs, reloads) => {
    const world = new World();
    const actor = world.actor();
    for (let n = 1; n <= 5; n += 1) actor.happens(news(n));
    const device = await world.open({ isSilent: true });
    if (!reloads) device.lastSeq = 0;
    device.line.say({ type: 'resume', lastSeq });
    await world.settle();
    actor.happens(news(6));
    await world.quiet();
    expect(seqsOf(device)).toEqual(seqs);
    expect(device.all('reload_needed')).toHaveLength(reloads);
    expect(device.faults).toEqual([]);
  });

  it.each(['"3"', 'null', '1e999', '{}'])(
    'after a resume from %s, which is no number, when a right one follows',
    async (place) => {
      const world = new World();
      world.actor().happens(news(1));
      const device = await world.open({ isSilent: true });
      device.line.say(`{"type":"resume","lastSeq":${place}}`);
      device.line.say('{"type":"resume"');
      await world.settle();
      expect(device.types()).toEqual(['hello']);
      device.resumes(0);
      await world.quiet();
      expect(seqsOf(device)).toEqual([1]);
    },
  );

  it('when rows were saved and not yet told, told twice, have holes, and the last one is gone', async () => {
    const world = new World();
    const actor = world.actor();
    for (let n = 1; n <= 9; n += 1) actor.happens(news(n));
    actor.forgets(4);
    actor.forgets(9);
    const held = actor.holdReads('after');
    const device = await world.open({ lastSeq: 2 });
    const live = { ...news(10), seq: 10, at: NOW } as StoredEvent;
    actor.rows.push(live);
    held.letGo();
    await world.settle();
    actor.tells(live);
    actor.tells(live);
    actor.keeps({ ...news(14), seq: 14, at: NOW } as StoredEvent);
    await world.quiet();
    expect(seqsOf(device)).toEqual([3, 5, 6, 7, 8, 10, 14]);
    expect(device.faults).toEqual([]);
  });

  it('when two resumes name two places while the first is read', async () => {
    const world = new World();
    const actor = world.actor();
    for (let n = 1; n <= 9; n += 1) actor.happens(news(n));
    actor.writes('Three ');
    const held = actor.holdReads('before');
    const device = await world.open({ isSilent: true });
    device.line.say({ type: 'resume', lastSeq: 2 });
    device.line.say({ type: 'resume', lastSeq: 6 });
    await world.settle();
    held.letGo();
    await world.settle();
    actor.writes('places');
    await world.quiet();
    expect(seqsOf(device)).toEqual([7, 8, 9]);
    expect(device.textOf()).toBe('Three places');
  });
});

describe('a device that misbehaves', () => {
  it('sends 10,000 commands at once: each has its own answer', async () => {
    const world = new World();
    const device = await world.open({ isQuick: true });
    const keys = Array.from({ length: 10_000 }, (_, n) => `key-${n}`);
    for (const idempotencyKey of keys)
      device.line.say({ type: 'run_command', command: 'tasks.get', input: {}, idempotencyKey });
    await world.settle();
    expect(device.all('command_answer').map((answer) => answer.idempotencyKey)).toEqual(keys);
    expect(world.actor().got).toHaveLength(10_000);
  });

  it('sends what is no message, and is served as before', async () => {
    const world = new World();
    const device = await world.open();
    const junk = [
      '',
      '{',
      'null',
      '[]',
      '7',
      '"resume"',
      '{"type":"constructor"}',
      '{"type":"resume","lastSeq":0,"x":1}',
    ];
    for (const one of [...junk, new Uint8Array([123, 125]), '['.repeat(100_000)]) device.line.say(one);
    await world.settle();
    world.actor().happens(news(1));
    await world.quiet();
    expect(device.line.closed).toBeUndefined();
    expect(device.types()).toEqual(['hello', 'replay_done', 'task_updated']);
  });
});
