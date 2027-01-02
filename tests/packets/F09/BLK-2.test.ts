// BLK-2: a person and a helper get the same result from the same command, and both are in the log.
// Contract: for each command.
import { describe, expect, it } from 'vitest';
import type { Task } from '../../../packages/protocol/src/index.ts';
import { loadCommandBus } from './built.ts';
import {
  agentId,
  baseId,
  helperCaller,
  helperId,
  makeAccess,
  makeApprovals,
  makeAudit,
  makeBaseStore,
  makeClock,
  makeFileStore,
  makeGate,
  makeIds,
  makePlatformStore,
  personCaller,
  taskId,
  userId,
  wsId,
} from './fakes.ts';
import { makeDocsBlock, makeMailBlock, makeProbes, makeRecordsBlock, makeTasksBlock } from './sample.ts';

const WS = wsId('ws-blk2');
const MEERA = userId('user-meera');
const AGENT = agentId('agent-meera');
const HELPER = helperId('helper-scout');

const setupBus = async () => {
  const createCommandBus = await loadCommandBus();
  const probes = makeProbes();
  const audit = makeAudit();
  const files = makeFileStore();
  const bases = makeBaseStore();
  const platform = makePlatformStore();
  const bus = createCommandBus({
    blocks: [makeTasksBlock(probes), makeDocsBlock(probes), makeRecordsBlock(probes), makeMailBlock(probes)],
    access: makeAccess(),
    gate: makeGate(),
    audit,
    clock: makeClock(),
    ids: makeIds('blk2'),
    approvals: makeApprovals(),
    files: (ws) => files.contextFor(ws),
    base: (ws, id) => bases.forWorkspace(ws)(id),
    work: (ws) => platform.workFor(ws),
    shared: (ws) => platform.sharedFor(ws),
  });
  return { bus, audit, files };
};

describe('BLK-2, a person and a helper get the same result and both are logged', () => {
  it('returns identical read results for person and helper and writes an audit line for each', async () => {
    const { bus, audit, files } = await setupBus();
    const person = personCaller(WS, MEERA);
    const helper = helperCaller(WS, MEERA, AGENT, HELPER);

    const created = await bus.run(person, 'tasks.create', { title: 'Review caterers', start: false }, 'k-seed-task');
    expect(created.kind).toBe('done');
    const savedDoc = await files.contextFor(WS).save(null, new TextEncoder().encode('Budget draft'), { kind: 'doc' });
    expect(savedDoc.ok).toBe(true);
    if (!savedDoc.ok) return;

    const readCases = [
      { id: 'tasks.list', input: {} },
      { id: 'docs.get', input: { ref: savedDoc.value.ref } },
    ] as const;

    for (const entry of readCases) {
      const beforeLog = audit.entries.length;
      const byPerson = await bus.run(person, entry.id, entry.input, `k-person-${entry.id}`);
      const byHelper = await bus.run(helper, entry.id, entry.input, `k-helper-${entry.id}`);

      expect(byPerson.kind).toBe('done');
      expect(byHelper).toEqual(byPerson);

      const added = audit.entries.slice(beforeLog).filter((line) => line.action === entry.id);
      expect(added.length).toBeGreaterThanOrEqual(2);
      expect(added.some((line) => line.by.type === 'person' && line.by.id === MEERA)).toBe(true);
      expect(added.some((line) => line.by.type === 'agent' && (line.by.id === HELPER || line.by.id === AGENT))).toBe(
        true,
      );
      expect(added.every((line) => line.onBehalfOf === MEERA)).toBe(true);
    }
  });

  it('produces the same shape for change commands called by person and helper and logs both', async () => {
    const { bus, audit } = await setupBus();
    const person = personCaller(WS, MEERA);
    const helper = helperCaller(WS, MEERA, AGENT, HELPER);

    const a = await bus.run(person, 'tasks.create', { title: 'Draft invite', start: true }, 'k-chg-person');
    const b = await bus.run(helper, 'tasks.create', { title: 'Draft invite', start: true }, 'k-chg-helper');
    expect(a.kind).toBe('done');
    expect(b.kind).toBe('done');
    if (a.kind !== 'done' || b.kind !== 'done') return;

    const taskA = a.output as Task;
    const taskB = b.output as Task;
    expect({ ...taskB, id: taskA.id }).toEqual(taskA);

    const recA = await bus.run(
      person,
      'records.add',
      { baseId: baseId('base-sales'), table: 'customers', values: { name: 'Kaveri Textiles' } },
      'k-rec-person',
    );
    const recB = await bus.run(
      helper,
      'records.add',
      { baseId: baseId('base-sales'), table: 'customers', values: { name: 'Kaveri Textiles' } },
      'k-rec-helper',
    );
    expect(recA.kind).toBe('done');
    expect(recB.kind).toBe('done');

    const loggedCreate = audit.entries.filter((line) => line.action === 'tasks.create');
    expect(loggedCreate.some((line) => line.by.type === 'person')).toBe(true);
    expect(loggedCreate.some((line) => line.by.type === 'agent')).toBe(true);
  });

  it('enforces usedBy and idempotency keys consistently across callers', async () => {
    const { bus } = await setupBus();
    const person = personCaller(WS, MEERA);
    const helper = helperCaller(WS, MEERA, AGENT, HELPER);

    // tasks.dismiss is usedBy: 'person' -> helper must be refused.
    const denied = await bus.run(helper, 'tasks.dismiss', { taskId: taskId('task-1') }, 'k-helper-person-only');
    expect(denied.kind).toBe('failed');
    if (denied.kind === 'failed') expect(denied.error.code).toBe('NOT_ALLOWED');

    // Repeating an idempotency key with identical input returns the cached answer without creating a second task.
    const first = await bus.run(person, 'tasks.create', { title: 'Once only', start: false }, 'k-idem-1');
    const second = await bus.run(person, 'tasks.create', { title: 'Once only', start: false }, 'k-idem-1');
    expect(first.kind).toBe('done');
    expect(second).toEqual(first);

    // Reusing the same idempotency key with different input returns KEY_REUSED.
    const reused = await bus.run(person, 'tasks.create', { title: 'Different title', start: false }, 'k-idem-1');
    expect(reused.kind).toBe('failed');
    if (reused.kind === 'failed') expect(reused.error.code).toBe('KEY_REUSED');
  });
});
