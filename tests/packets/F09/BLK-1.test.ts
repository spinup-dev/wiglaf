// BLK-1: turning a block off takes away its page, tools, tiles and results.
// Turning it on brings the same data back.
import { describe, expect, it } from 'vitest';
import type { Task } from '../../../packages/protocol/src/index.ts';
import { loadCore } from './built.ts';
import {
  agentId,
  makeAccess,
  makeApprovals,
  makeAudit,
  makeBaseStore,
  makeClock,
  makeFileStore,
  makeGate,
  makeIds,
  makePlatformStore,
  makeSearchIndex,
  personCaller,
  refOf,
  userId,
  wsId,
} from './fakes.ts';
import { makeDocsBlock, makeMailBlock, makeProbes, makeRecordsBlock, makeTasksBlock } from './sample.ts';

const WS_A = wsId('ws-blk1-a');
const WS_B = wsId('ws-blk1-b');
const MEERA = userId('user-meera');
const AGENT_A = agentId('agent-a');

const setupHost = async () => {
  const { createBlockHost } = await loadCore();
  const probes = makeProbes();
  const fileStore = makeFileStore();
  const baseStore = makeBaseStore();
  const platformStore = makePlatformStore();
  const search = makeSearchIndex();
  const host = createBlockHost({
    blocks: [makeTasksBlock(probes), makeDocsBlock(probes), makeRecordsBlock(probes), makeMailBlock(probes)],
    access: makeAccess(),
    gate: makeGate(),
    audit: makeAudit(),
    clock: makeClock(),
    ids: makeIds('blk1'),
    approvals: makeApprovals(),
    files: (ws) => fileStore.contextFor(ws),
    base: (ws, id) => baseStore.forWorkspace(ws)(id),
    work: (ws) => platformStore.workFor(ws),
    shared: (ws) => platformStore.sharedFor(ws),
    fileStore,
    baseStore,
    platformStore,
    search,
    deleteSearchForWorkspace: (ws) => search.deleteWorkspace(ws),
  });
  return { host, search, fileStore };
};

describe('BLK-1, turning a block off hides it without deleting its data', () => {
  it('hides page, tools, tiles, settings and search results when off, and restores the same data when on', async () => {
    const { host, search } = await setupHost();
    const callerA = personCaller(WS_A, MEERA);
    const callerB = personCaller(WS_B, MEERA);

    const created = await host.bus.run(
      callerA,
      'tasks.create',
      { title: 'Book Glasshouse venue', start: true },
      'key-blk1-create-a',
    );
    expect(created.kind).toBe('done');
    if (created.kind !== 'done') return;
    const task = created.output as Task;
    const taskRef = refOf('tasks', 'task', task.id);

    await host.bus.run(callerB, 'tasks.create', { title: 'Other workspace task', start: true }, 'key-blk1-create-b');

    const docRef = refOf('docs', 'doc', 'doc-venue');
    await search.put({
      workspaceId: WS_A,
      ref: taskRef,
      title: 'Book Glasshouse venue',
      blockId: 'tasks',
      type: 'task',
      updatedAt: 1,
      agentId: AGENT_A,
    });
    await search.put({
      workspaceId: WS_A,
      ref: docRef,
      title: 'Glasshouse contract',
      blockId: 'docs',
      type: 'doc',
      updatedAt: 2,
      agentId: AGENT_A,
    });

    // Enabled state: page, tools, tile/card, settings, search all present.
    expect(await host.isEnabled(WS_A, 'tasks')).toBe(true);
    expect(await host.pageFor(WS_A, '/tasks')).not.toBeNull();
    expect((await host.toolsFor(WS_A)).some((t) => t.id === 'tasks.list')).toBe(true);
    expect((await host.cardFor(callerA, taskRef)).ok).toBe(true);
    expect((await host.settingsFor(WS_A)).some((s) => s.blockId === 'tasks')).toBe(true);
    const beforeSearch = await host.search({ workspaceId: WS_A, userId: MEERA, role: 'owner' }, 'Glasshouse');
    expect(beforeSearch.rows.map((r) => r.ref)).toContain(taskRef);
    expect(beforeSearch.rows.map((r) => r.ref)).toContain(docRef);

    // Turn tasks off in WS_A only.
    await host.setEnabled(WS_A, 'tasks', false);
    expect(await host.isEnabled(WS_A, 'tasks')).toBe(false);
    expect(await host.pageFor(WS_A, '/tasks')).toBeNull();
    expect((await host.toolsFor(WS_A)).some((t) => t.id.startsWith('tasks.'))).toBe(false);
    expect((await host.settingsFor(WS_A)).some((s) => s.blockId === 'tasks')).toBe(false);

    const blockedRun = await host.bus.run(callerA, 'tasks.list', {}, 'key-blk1-off-list');
    expect(blockedRun.kind).toBe('failed');
    if (blockedRun.kind === 'failed') {
      expect(['NOT_FOUND', 'NOT_ALLOWED_HERE']).toContain(blockedRun.error.code);
    }

    const blockedCard = await host.cardFor(callerA, taskRef);
    expect(blockedCard.ok).toBe(false);
    if (!blockedCard.ok) expect(blockedCard.error.code).toBe('NOT_FOUND');

    const offSearch = await host.search({ workspaceId: WS_A, userId: MEERA, role: 'owner' }, 'Glasshouse');
    expect(offSearch.rows.map((r) => r.ref)).not.toContain(taskRef);
    expect(offSearch.rows.map((r) => r.ref)).toContain(docRef);

    // WS_B is untouched while tasks is off in WS_A.
    expect(await host.isEnabled(WS_B, 'tasks')).toBe(true);
    expect(await host.pageFor(WS_B, '/tasks')).not.toBeNull();
    const listB = await host.bus.run(callerB, 'tasks.list', {}, 'key-blk1-b-list');
    expect(listB.kind).toBe('done');

    // Turn tasks back on in WS_A: page, tools, tiles, settings and search come back with the exact same data.
    await host.setEnabled(WS_A, 'tasks', true);
    expect(await host.pageFor(WS_A, '/tasks')).not.toBeNull();
    expect((await host.toolsFor(WS_A)).some((t) => t.id === 'tasks.list')).toBe(true);
    expect((await host.settingsFor(WS_A)).some((s) => s.blockId === 'tasks')).toBe(true);

    const restoredList = await host.bus.run(callerA, 'tasks.list', {}, 'key-blk1-on-list');
    expect(restoredList.kind).toBe('done');
    if (restoredList.kind === 'done') {
      const rows = (restoredList.output as { rows: Task[] }).rows;
      expect(rows.map((r) => r.id)).toContain(task.id);
      expect(rows.find((r) => r.id === task.id)?.title).toBe('Book Glasshouse venue');
    }

    const restoredCard = await host.cardFor(callerA, taskRef);
    expect(restoredCard.ok).toBe(true);
    if (restoredCard.ok) expect(restoredCard.value.title).toBe('Book Glasshouse venue');

    const restoredSearch = await host.search({ workspaceId: WS_A, userId: MEERA, role: 'owner' }, 'Glasshouse');
    expect(restoredSearch.rows.map((r) => r.ref)).toContain(taskRef);
  });
});
