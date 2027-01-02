// ENG-4: what the person adds mid-task is read before the next step. It's saved in `pending_steers`, survives a restart, and is used once.
import { beforeEach, expect, it } from 'vitest';
import type { TurnId } from '../../../packages/protocol/src/index.ts';
import { atEachCall } from './crash.ts';
import { ok, resultsSince, timesSaid } from './outside.ts';
import { holdTime, until } from './power.ts';
import { type Life, World } from './world.ts';

const ASK = 'Find a hall for 120 people';
const ADDED = 'Only in Jaipur, please';

/** A turn of two tools and an answer. The first tool works until the test opens the door for it. */
const halls = (): { world: World; open: () => void } => {
  const world = new World();
  let open = (): void => {};
  const opened = new Promise<void>((done) => {
    open = done;
  });
  world.out.give({ name: 'halls.list', risk: 'read', run: () => opened.then(() => ok({ halls: 9 })) });
  const steps = [
    { calls: [{ name: 'halls.list', args: {} }] },
    { calls: [{ name: 'web.read', args: { url: 'https://halls.example' } }] },
  ];
  world.out.script = (request) => steps[resultsSince(request, ASK)] ?? { text: 'The glasshouse in Jaipur.' };
  return { world, open };
};
const inTheTool = async (world: World, life: Life): Promise<TurnId> => {
  const turn = await world.say(life, ASK);
  await until('the first tool is at work', () => world.out.callsOf('halls.list').length === 1);
  return turn;
};
const steers = (world: World) => world.file.rows('SELECT turn_id, text, used_at FROM pending_steers');

beforeEach(() => holdTime());

it('it is saved at once, read before the next step, and used once', async () => {
  const { world, open } = halls();
  const life = await world.wake();
  const turn = await inTheTool(world, life);

  const steer = { type: 'steer', to: { turnId: turn }, text: ADDED, ...world.key() } as const;
  expect(await life.send(steer)).toMatchObject({ ok: true });
  expect(steers(world), 'saved while the tool is still at work').toEqual([
    { turn_id: turn, text: ADDED, used_at: null },
  ]);
  expect(world.out.asks, 'what is under way is not cut short').toHaveLength(1);

  open();
  expect(await world.ended(turn)).toMatchObject({ outcome: 'done' });
  const [first, ...later] = world.out.asks;
  expect(first && timesSaid(first, ADDED)).toBe(0);
  expect(later, 'a step with each of the two results').toHaveLength(2);
  expect(later.map((request) => timesSaid(request, ADDED))).toEqual([1, 1]);
  expect(steers(world)).toEqual([{ turn_id: turn, text: ADDED, used_at: expect.any(Number) }]);

  await world.hear(life, 'Thanks');
  expect(steers(world), 'the next turn does not use it again').toHaveLength(1);
  const last = world.out.asks.at(-1);
  expect(last && timesSaid(last, ADDED), 'at most what the chat itself holds').toBeLessThanOrEqual(1);
});

it('it survives a restart at any moment: each later step has read it, once', async () => {
  await atEachCall({
    before: async () => {
      const { world, open } = halls();
      const life = await world.wake();
      const turn = await inTheTool(world, life);
      const steer = { type: 'steer', to: { turnId: turn }, text: ADDED, ...world.key() } as const;
      expect(await life.send(steer)).toMatchObject({ ok: true });
      return { world, life, what: { turn, open, asked: world.out.asks.length } };
    },
    act: async ({ what }) => what.open(),
    isDone: ({ world, what }) => world.hasEnded(what.turn),
    after: async ({ world, what, died }) => {
      expect(await world.ended(what.turn), died).toMatchObject({ outcome: 'done' });
      const later = world.out.asks.slice(what.asked);
      expect(later.length, died).toBeGreaterThan(0);
      for (const request of later) expect(timesSaid(request, ADDED), died).toBe(1);
      expect(steers(world), died).toEqual([{ turn_id: what.turn, text: ADDED, used_at: expect.any(Number) }]);
    },
  });
}, 120_000);
