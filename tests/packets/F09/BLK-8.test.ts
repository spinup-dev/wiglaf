// BLK-8: undo works for every `change` command. Do, undo, and the state is the same.
// The bus owns commands.undo: it reruns the command's undo() with the stored input and output.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Task } from '../../../packages/protocol/src/index.ts';
import { setupWorld, undoWith, type World } from './harness.ts';
import { personCaller, userId, wsId } from './fakes.ts';
import { SALES_BASE } from './sample.ts';

const WS = wsId('ws-blk8');
const MEERA = userId('user-meera');

describe('BLK-8, every change command undoes and restores the prior state', () => {
  let world: World;
  beforeEach(async () => {
    world = await setupWorld(WS);
  });

  it('requires an undo memento on every registered change command', () => {
    const changeCommands = world.blocks.flatMap((block) =>
      block.commands.filter((command) => command.risk === 'change'),
    );
    expect(changeCommands.length).toBeGreaterThanOrEqual(4);
    for (const command of changeCommands) {
      expect(typeof command.undo, `${command.id} has no undo`).toBe('function');
    }
  });

  it('creates a task and undo removes it, restoring the exact list', async () => {
    const caller = personCaller(WS, MEERA);
    const before = await world.bus.run(caller, 'tasks.list', {}, 'k8-list-before');
    expect(before.kind).toBe('done');

    const created = await world.bus.run(
      caller,
      'tasks.create',
      { title: 'Book caterer', start: true },
      'k8-create',
    );
    expect(created.kind).toBe('done');
    expect(world.platform.tasksFor(WS).size).toBe(1);

    const undone = await undoWith(world.bus, caller, 'k8-create', 'k8-undo-create');
    expect(undone.kind).toBe('done');
    expect(world.platform.tasksFor(WS).size).toBe(0);

    const after = await world.bus.run(caller, 'tasks.list', {}, 'k8-list-after');
    expect(after).toEqual(before);
  });

  it('sets a task done and undo restores its previous status', async () => {
    const caller = personCaller(WS, MEERA);
    const created = await world.bus.run(
      caller,
      'tasks.create',
      { title: 'Call the florist', start: true },
      'k8-seed',
    );
    expect(created.kind).toBe('done');
    if (created.kind !== 'done') return;
    const task = created.output as Task;

    const done = await world.bus.run(caller, 'tasks.set_done', { taskId: task.id, done: true }, 'k8-done');
    expect(done.kind).toBe('done');
    const resolved = world.platform.tasksFor(WS).get(task.id);
    expect(resolved?.status).toBe('resolved');

    const undone = await undoWith(world.bus, caller, 'k8-done', 'k8-undo-done');
    expect(undone.kind).toBe('done');
    const restored = world.platform.tasksFor(WS).get(task.id);
    expect(restored?.status).toBe('working');
  });

  it('changes a document and undo puts the old bytes back', async () => {
    const caller = personCaller(WS, MEERA);
    const initial = new TextEncoder().encode('Venue brief version one');
    const seeded = await world.files.contextFor(WS).save(null, initial, { kind: 'doc', title: 'Venue brief' });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) return;
    const ref = seeded.value.ref;

    const changed = await world.bus.run(
      caller,
      'docs.change',
      { ref, ops: [{ op: 'insert', after: null, blocks: ['a new paragraph'] }] },
      'k8-doc-change',
    );
    expect(changed.kind).toBe('done');
    const afterChange = await world.bus.run(caller, 'docs.get', { ref }, 'k8-doc-get-changed');
    expect(afterChange.kind).toBe('done');
    if (afterChange.kind !== 'done') return;
    expect((afterChange.output as { blocks: string[] }).blocks[0]).not.toBe('Venue brief version one');

    const undone = await undoWith(world.bus, caller, 'k8-doc-change', 'k8-undo-doc');
    expect(undone.kind).toBe('done');
    const restored = await world.bus.run(caller, 'docs.get', { ref }, 'k8-doc-get-restored');
    expect(restored.kind).toBe('done');
    if (restored.kind !== 'done') return;
    expect((restored.output as { blocks: string[] }).blocks[0]).toBe('Venue brief version one');
  });

  it('adds a record and undo removes the same row', async () => {
    const caller = personCaller(WS, MEERA);
    expect(world.bases.rowsFor(WS, SALES_BASE)).toHaveLength(0);

    const added = await world.bus.run(
      caller,
      'records.add',
      { baseId: SALES_BASE, table: 'customers', values: { name: 'Kaveri Textiles' } },
      'k8-rec-add',
    );
    expect(added.kind).toBe('done');
    expect(world.bases.rowsFor(WS, SALES_BASE)).toHaveLength(1);

    const undone = await undoWith(world.bus, caller, 'k8-rec-add', 'k8-undo-rec');
    expect(undone.kind).toBe('done');
    expect(world.bases.rowsFor(WS, SALES_BASE)).toHaveLength(0);
  });
});
