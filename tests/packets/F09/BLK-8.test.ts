// BLK-8: undo works for every `change` command. Do, undo, and the state is the same.
// 'commands.undo' runs the command's own undo() with its input and output, which are kept for 7 days.
import { describe, expect, it } from 'vitest';
import type { Caller, CommandId } from '../../../packages/protocol/src/index.ts';
import { DAY, helper, holds, OTHER_WS, person, WS } from './fakes.ts';
import { BASE } from './sample.ts';
import { fill, openWorld, type World } from './world.ts';

/** Every 'change' command of the sample, over the items that fill() makes. */
const CHANGES: [CommandId, unknown][] = [
  ['tasks.create', { title: 'Ask three caterers', start: true }],
  ['tasks.set_done', { taskId: 'task-1', done: true }],
  ['tasks.set_cap', { taskId: 'task-1', usd: 5 }],
  ['docs.change', { ref: 'item://docs/doc/doc-1', ops: [{ op: 'insert', after: null, blocks: ['Plan', 'Who'] }] }],
  ['records.add', { baseId: BASE, table: 'customers', values: { name: 'Kaveri Textiles' } }],
];
const TICK = ['tasks.set_done', { taskId: 'task-1', done: true }] as const;

const filled = async (): Promise<World> => {
  const world = await openWorld();
  await fill(world, 'Lantern');
  return world;
};
const undo = ({ bus }: World, key: string, by = 'undo-1', caller: Caller = person()) =>
  bus.run(caller, 'commands.undo', { idempotencyKey: key }, by);

describe('BLK-8, do and undo', () => {
  it.each(CHANGES)('%s', async (id, input) => {
    const world = await filled();
    const before = await holds(world.land, WS);
    expect(await world.bus.run(person(), id, input, 'do-1')).toMatchObject({ kind: 'done' });
    expect(await holds(world.land, WS)).not.toEqual(before);
    expect(await undo(world, 'do-1')).toMatchObject({ kind: 'done' });
    expect(await holds(world.land, WS)).toEqual(before);
    expect(world.land.audit.lines.map(({ action }) => action)).toContain('commands.undo');
  });

  it('the cases above are all the change commands there are', async () => {
    const { blocks } = await openWorld();
    const changes = blocks.flatMap(({ commands }) => commands).filter(({ risk }) => risk === 'change');
    expect(changes.map(({ id }) => id).sort()).toEqual(CHANGES.map(([id]) => id).sort());
  });

  it.each(CHANGES)('%s, undone after a restart', async (id, input) => {
    const world = await filled();
    const before = await holds(world.land, WS);
    await world.bus.run(person(), id, input, 'do-1');
    const again = await openWorld({ land: world.land });
    expect(await undo(again, 'do-1')).toMatchObject({ kind: 'done' });
    expect(await holds(world.land, WS)).toEqual(before);
  });

  it('what a helper did, a person can undo', async () => {
    const world = await filled();
    const before = await holds(world.land, WS);
    await world.bus.run(helper(), ...TICK, 'do-1');
    expect(await undo(world, 'do-1')).toMatchObject({ kind: 'done' });
    expect(await holds(world.land, WS)).toEqual(before);
  });
});

describe('BLK-8, an undo that did nothing never says that it did', () => {
  /** Ticked off, and then an undo that has to fail. */
  const refused = async (key: string, prepare: (world: World) => unknown, caller?: Caller) => {
    const world = await filled();
    await world.bus.run(person(), ...TICK, 'do-1');
    await prepare(world);
    const before = await holds(world.land, WS);
    expect(await undo(world, key, 'undo-2', caller)).toMatchObject({ kind: 'failed' });
    expect(await holds(world.land, WS)).toEqual(before);
  };

  it('works up to 7 days later', async () => {
    const world = await filled();
    await world.bus.run(person(), ...TICK, 'do-1');
    world.land.clock.advance(7 * DAY - 1);
    expect(await undo(world, 'do-1')).toMatchObject({ kind: 'done' });
  });

  it('later than 7 days', () => refused('do-1', ({ land }) => land.clock.advance(7 * DAY + 1)));

  it('a key that nobody used', () => refused('do-9', () => undefined));

  it("another workspace's key", () =>
    refused(
      'do-1',
      () => undefined,
      person({ workspaceId: OTHER_WS, onBehalfOf: 'user-ben' as Caller['onBehalfOf'] }),
    ));

  it('a second time, after the person did it again', () =>
    refused('do-1', async (world) => {
      await undo(world, 'do-1');
      await world.bus.run(person(), ...TICK, 'do-2');
    }));

  it('when what it was about is gone', () => refused('do-1', ({ land }) => land.stores.platform.deleteAll(WS)));
});
