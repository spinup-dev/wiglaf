// BLK-5: everything exports, and deleting the workspace deletes it.
// After export and delete the test looks in every store kind the manifests name
// ('files' | 'base' | 'platform' | 'nothing'), plus the search index the host owns.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Ref, Task, UserId, WorkspaceId } from '../../../packages/protocol/src/index.ts';
import { setupWorld, type World } from './harness.ts';
import { agentId, personCaller, refOf, userId, wsId } from './fakes.ts';
import { SALES_BASE } from './sample.ts';

const WS_A = wsId('ws-blk5-a');
const WS_B = wsId('ws-blk5-b');
const OWNER = userId('user-owner');
const AGENT = agentId('agent-index');

const MARK_A = 'BLK5-MARKER-A';
const MARK_B = 'BLK5-MARKER-B';

interface Seeded {
  taskRef: Ref;
  customerRef: Ref;
  docRef: Ref;
}

/** Puts one row in each store kind the sample blocks use, in one workspace. */
const seed = async (world: World, ws: WorkspaceId, user: UserId, mark: string): Promise<Seeded> => {
  const caller = personCaller(ws, user);
  const created = await world.bus.run(
    caller,
    'tasks.create',
    { title: `${mark} task`, start: true },
    `k5-task-${mark}`,
  );
  expect(created.kind).toBe('done');
  if (created.kind !== 'done') throw new Error('task seed failed');
  const task = created.output as Task;

  const saved = await world.files
    .contextFor(ws)
    .save(null, new TextEncoder().encode(`${mark} document body`), { kind: 'doc', title: `${mark} doc` });
  expect(saved.ok).toBe(true);
  if (!saved.ok) throw new Error('doc seed failed');

  const added = await world.bus.run(
    caller,
    'records.add',
    { baseId: SALES_BASE, table: 'customers', values: { name: `${mark} customer` } },
    `k5-rec-${mark}`,
  );
  expect(added.kind).toBe('done');
  if (added.kind !== 'done') throw new Error('record seed failed');

  await world.search.put({
    workspaceId: ws,
    ref: refOf('tasks', 'task', task.id),
    title: `${mark} search row`,
    blockId: 'tasks',
    type: 'task',
    updatedAt: 1,
    agentId: AGENT,
  });

  return {
    taskRef: refOf('tasks', 'task', task.id),
    customerRef: refOf('records', 'customer', added.output.id),
    docRef: saved.value.ref,
  };
};

const counts = (world: World, ws: WorkspaceId) => ({
  files: world.files.countFor(ws),
  base: world.bases.countFor(ws),
  platform: world.platform.countFor(ws),
  search: world.search.countFor(ws),
});

describe('BLK-5, workspace export and deletion across every store', () => {
  let world: World;
  beforeEach(async () => {
    world = await setupWorld(WS_A);
  });

  it('exports every block with its store kind, formats and items, scoped to one workspace', async () => {
    const refsA = await seed(world, WS_A, OWNER, MARK_A);
    await seed(world, WS_B, userId('user-b'), MARK_B);
    const caller = personCaller(WS_A, OWNER);

    const exported = await world.host.exportWorkspace(WS_A, caller);
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;
    const data = exported.value;
    expect(data.workspaceId).toBe(WS_A);

    const byId = Object.fromEntries(data.blocks.map((entry) => [entry.blockId, entry]));
    expect(Object.keys(byId).sort()).toEqual(['docs', 'mail', 'records', 'tasks']);
    expect(byId.tasks?.stores).toBe('platform');
    expect(byId.docs?.stores).toBe('files');
    expect(byId.records?.stores).toBe('base');
    expect(byId.mail?.stores).toBe('nothing');
    expect(byId.tasks?.exportAs).toEqual(['md', 'original']);
    expect(byId.docs?.exportAs).toEqual(['docx', 'pdf', 'md']);
    expect(byId.records?.exportAs).toEqual(['csv', 'xlsx']);
    expect(byId.mail?.exportAs).toEqual([]);

    expect(JSON.stringify(byId.tasks?.items)).toContain(`${MARK_A} task`);
    expect(JSON.stringify(byId.tasks?.items)).toContain(refsA.taskRef);
    expect(JSON.stringify(byId.docs?.items)).toContain(`${MARK_A} document body`);
    expect(JSON.stringify(byId.records?.items)).toContain(`${MARK_A} customer`);
    // The other workspace never leaks into this export.
    expect(JSON.stringify(data)).not.toContain(MARK_B);
  });

  it('deletes the workspace and leaves every named store, search and card empty, with the other workspace intact', async () => {
    const refsA = await seed(world, WS_A, OWNER, MARK_A);
    await seed(world, WS_B, userId('user-b'), MARK_B);

    expect(counts(world, WS_A)).toEqual({ files: 1, base: 1, platform: 1, search: 1 });
    const caller = personCaller(WS_A, OWNER);

    const removed = await world.host.deleteWorkspace(WS_A, caller);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.value.removed).toBeGreaterThan(0);

    // Look in every store the manifests name.
    for (const block of world.blocks) {
      if (block.stores === 'files') expect(world.files.countFor(WS_A), block.id).toBe(0);
      if (block.stores === 'base') expect(world.bases.countFor(WS_A), block.id).toBe(0);
      if (block.stores === 'platform') expect(world.platform.countFor(WS_A), block.id).toBe(0);
      // 'nothing' (mail) owns no store: its data is the sent act, not a workspace table.
      if (block.stores === 'nothing') expect(block.items).toEqual([]);
    }
    expect(await world.files.listWorkspace(WS_A)).toHaveLength(0);
    expect(world.search.countFor(WS_A)).toBe(0);
    expect(counts(world, WS_A)).toEqual({ files: 0, base: 0, platform: 0, search: 0 });

    // Results and cards are gone too.
    expect((await world.host.cardFor(caller, refsA.taskRef)).ok).toBe(false);
    expect((await world.host.cardFor(caller, refsA.customerRef)).ok).toBe(false);
    expect((await world.host.cardFor(caller, refsA.docRef)).ok).toBe(false);
    const found = await world.host.search(
      { workspaceId: WS_A, userId: OWNER, role: 'owner' },
      MARK_A,
      { limit: 20 },
    );
    expect(found.rows).toEqual([]);

    // The other workspace is untouched.
    expect(counts(world, WS_B)).toEqual({ files: 1, base: 1, platform: 1, search: 1 });
  });
});
