// Concrete contract checks on the clock, id source, and stateful fakes across ports.ts, compute.ts, models.ts and services.ts.
import { expect } from 'vitest';
import type { BrowserDriver, Lease, SandboxDriver } from '../../../contracts/protocol/compute.ts';
import type { AgentId, HandId, Millis, Ref, TaskId, UserId, WorkspaceId } from '../../../contracts/protocol/ids.ts';
import type { ModelChunk, ModelRouter } from '../../../contracts/protocol/models.ts';
import type { Audit, Budget, FileStore, IdSource, SearchIndex, Vault } from '../../../contracts/protocol/ports.ts';
import type { Files, Memory, WorkStore } from '../../../contracts/protocol/services.ts';
import type { Task } from '../../../contracts/protocol/work.ts';
import type { FakeClock } from './built.ts';

const WS_A = 'ws-lantern-a' as WorkspaceId;
const WS_B = 'ws-lantern-b' as WorkspaceId;
const USER_A = 'user-meera' as UserId;
const AGENT_A = 'agent-meera' as AgentId;
const HAND_A = 'hand-1' as HandId;
const TASK_A = 'task-1' as TaskId;
const MORNING: Millis = Date.UTC(2027, 0, 5, 3, 40);
const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

export const checkClock = async (makeClock: (start?: Millis) => FakeClock): Promise<void> => {
  const clock = makeClock(MORNING);
  const other = makeClock(MORNING);
  expect(clock.now()).toBe(MORNING);
  await new Promise((resolve) => setTimeout(resolve, 25));
  expect(clock.now()).toBe(MORNING);
  clock.advance(60_000);
  expect(clock.now()).toBe(MORNING + 60_000);
  expect(other.now()).toBe(MORNING);
  const later = Date.UTC(2027, 0, 6, 12, 0);
  clock.set(later);
  expect(clock.now()).toBe(later);
  await new Promise((resolve) => setTimeout(resolve, 25));
  expect(clock.now()).toBe(later);
};

export const checkIdSource = (makeIds: () => IdSource): void => {
  const first = makeIds();
  const second = makeIds();
  const batch = Array.from({ length: 100 }, () => first.next());
  expect(batch.every((id) => typeof id === 'string' && id.length > 0)).toBe(true);
  expect(new Set(batch).size).toBe(100);
  expect(Array.from({ length: 10 }, () => second.next())).toEqual(batch.slice(0, 10));
};

export const checkFileStore = async (store: FileStore): Promise<void> => {
  const body = encode('120 badges for Lantern Events');
  const saved = await store.put(WS_A, body);
  expect(saved.key.startsWith(`${WS_A}/`)).toBe(true);
  expect(saved.hash).toMatch(/^[0-9a-f]{64}$/);
  const got = await store.get(WS_A, saved.key);
  expect(got.ok).toBe(true);
  if (got.ok) expect(Array.from(got.value)).toEqual(Array.from(body));
  expect((await store.get(WS_B, saved.key)).ok).toBe(false);
  expect((await store.signedUrl(WS_A, saved.key, 60)).length).toBeGreaterThan(0);
  await store.delete(WS_A, saved.key);
  const gone = await store.get(WS_A, saved.key);
  expect(gone.ok).toBe(false);
  if (!gone.ok) expect(gone.error.code).toBe('NOT_FOUND');
  const a2 = await store.put(WS_A, encode('alpha'));
  const b1 = await store.put(WS_B, encode('beta'));
  expect((await store.deleteAll(WS_A)).deleted).toBeGreaterThanOrEqual(1);
  expect((await store.get(WS_A, a2.key)).ok).toBe(false);
  expect((await store.get(WS_B, b1.key)).ok).toBe(true);
};

export const checkAudit = async (audit: Audit): Promise<void> => {
  const one = await audit.append({ by: { type: 'person', id: USER_A }, action: 'test.one' });
  const two = await audit.append({ by: { type: 'person', id: USER_A }, action: 'test.two' });
  expect(two).toBeGreaterThan(one);
};

export const checkSearchIndex = async (search: SearchIndex): Promise<void> => {
  const ref: Ref = 'item://docs/doc/venue-quote';
  await search.put({
    workspaceId: WS_A,
    ref,
    title: 'Glasshouse Venue Quote',
    text: 'Sunlight hall',
    blockId: 'docs',
    type: 'doc',
    updatedAt: MORNING,
    agentId: AGENT_A,
  });
  const found = await search.find({ workspaceId: WS_A, userId: USER_A, role: 'owner' }, 'Glasshouse', { limit: 10 });
  expect(found.rows.some((row) => row.ref === ref)).toBe(true);
  const other = await search.find({ workspaceId: WS_B, userId: USER_A, role: 'owner' }, 'Glasshouse', { limit: 10 });
  expect(other.rows.some((row) => row.ref === ref)).toBe(false);
  await search.remove(WS_A, ref);
  const after = await search.find({ workspaceId: WS_A, userId: USER_A, role: 'owner' }, 'Glasshouse', { limit: 10 });
  expect(after.rows.some((row) => row.ref === ref)).toBe(false);
};

export const checkBudget = async (budget: Budget): Promise<void> => {
  const what = { personId: USER_A, agentId: AGENT_A, kind: 'llm' as const, dedupeKey: 'turn-1' };
  const held = await budget.hold(what, 0.25);
  expect(held.ok).toBe(true);
  if (held.ok) {
    expect(held.value.id.length).toBeGreaterThan(0);
    expect((await held.value.extend()).ok).toBe(true);
    expect((await held.value.settle({ usd: 0.1, units: 1000, provider: 'fake' })).ok).toBe(true);
  }
  const freed = await budget.hold({ ...what, dedupeKey: 'turn-2' }, 0.1);
  expect(freed.ok).toBe(true);
  if (freed.ok) await freed.value.free();
  const ran = await budget.within({ ...what, dedupeKey: 'turn-3' }, 0.2, async () => ({
    value: 'done',
    spent: { usd: 0.05, units: 500, provider: 'fake' },
  }));
  expect(ran).toEqual({ ok: true, value: 'done' });
  expect((await budget.takeUnits('private_messages', 1)).ok).toBe(true);
};

export const checkVault = async (vault: Vault): Promise<void> => {
  const started = await vault.begin({ ws: WS_A, userId: USER_A, provider: 'google' });
  expect(started.ok).toBe(true);
  if (!started.ok) return;
  const finished = await vault.finish({ provider: 'google', state: started.value.state, code: 'code-1' });
  expect(finished.ok).toBe(true);
  if (!finished.ok) return;
  let seenToken = '';
  const used = await vault.withToken(finished.value.id, async (token) => {
    seenToken = token;
    return 'called';
  });
  expect(used).toEqual({ ok: true, value: { value: 'called', tier: 'private_no_train', allowFree: false } });
  expect(seenToken.length).toBeGreaterThan(0);
  expect((await vault.disconnect(finished.value.id)).ok).toBe(true);
  expect((await vault.withToken(finished.value.id, async () => 'again')).ok).toBe(false);
};

export const checkSandboxDriver = async (driver: SandboxDriver): Promise<void> => {
  const spec = { handId: HAND_A, workspaceId: WS_A, agentId: AGENT_A, tier: 2 as const, egress: [] };
  const first = await driver.provision(spec);
  const second = await driver.provision(spec);
  expect(first.ok && second.ok).toBe(true);
  if (!first.ok || !second.ok) return;
  expect(second.value.externalId).toBe(first.value.externalId);
  const lease: Lease = { handId: HAND_A, epoch: 1, externalId: first.value.externalId };
  expect((await driver.start(lease)).ok).toBe(true);
  const bytes = encode('hello sandbox');
  const wrote = await driver.write(lease, 'notes.txt', bytes);
  expect(wrote.ok).toBe(true);
  if (!wrote.ok) return;
  const readBack = await driver.read(lease, 'notes.txt');
  expect(readBack.ok).toBe(true);
  if (readBack.ok) {
    expect(Array.from(readBack.value.body)).toEqual(Array.from(bytes));
    expect(readBack.value.hash).toBe(wrote.value.hash);
  }
  const conflict = await driver.write(lease, 'notes.txt', encode('clash'), 'wrong-hash');
  expect(conflict.ok).toBe(false);
  if (!conflict.ok) expect(conflict.error.code).toBe('CONFLICT');
  const ran = await driver.exec(lease, 'echo ok', { timeoutMs: 5_000, idempotencyKey: 'exec-1' });
  expect(ran.ok).toBe(true);
  expect((await driver.remove(lease, 'notes.txt')).ok).toBe(true);
  const missing = await driver.read(lease, 'notes.txt');
  expect(missing.ok).toBe(false);
  if (!missing.ok) expect(missing.error.code).toBe('NOT_FOUND');
  expect((await driver.destroy(lease)).ok).toBe(true);
  expect((await driver.read(lease, 'notes.txt')).ok).toBe(false);
};

export const checkBrowserDriver = async (driver: BrowserDriver): Promise<void> => {
  const lease: Lease = { handId: HAND_A, epoch: 1, externalId: 'browser-1' };
  expect((await driver.open(lease, 'https://example.invalid')).ok).toBe(true);
  const text = await driver.text(lease);
  expect(text.ok).toBe(true);
  if (text.ok) expect(text.value.untrusted).toBe(true);
  expect((await driver.stop(lease)).ok).toBe(true);
};

export const checkModelRouter = async (router: ModelRouter): Promise<void> => {
  const streamed = await router.stream({
    taskClass: 'triage',
    sources: [],
    needs: [],
    messages: [{ role: 'user', content: 'Hello' }],
    tools: [],
    stablePrefixHash: '0'.repeat(64),
    maxUsd: 0.1,
  });
  expect(streamed.ok).toBe(true);
  if (!streamed.ok) return;
  const chunks: ModelChunk[] = [];
  for await (const chunk of streamed.value) chunks.push(chunk);
  expect(chunks.at(-1)?.type).toBe('end');
};

export const checkMemory = async (memory: Memory): Promise<void> => {
  const saved = await memory.save({
    scope: 'workspace',
    topic: 'venues',
    content: 'Prefer sunlit halls for Lantern Events',
    isGuess: false,
    source: 'you_said_it',
    privacy: 'private_no_train',
  });
  expect(saved.ok).toBe(true);
  if (!saved.ok) return;
  expect((await memory.find('sunlit', 10)).some((item) => item.id === saved.value.id)).toBe(true);
  const fixed = await memory.fix(saved.value.id, 'Prefer quiet sunlit halls');
  expect(fixed.ok).toBe(true);
  if (fixed.ok) expect(fixed.value.content).toBe('Prefer quiet sunlit halls');
  expect((await memory.forget(saved.value.id)).ok).toBe(true);
  expect((await memory.find('sunlit', 10)).some((item) => item.id === saved.value.id)).toBe(false);
};

export const checkFiles = async (files: Files): Promise<void> => {
  const v1 = encode('# Venue shortlist');
  const first = await files.save({ ref: null, kind: 'doc', body: v1, title: 'Shortlist', privacy: 'private_no_train' });
  expect(first.ok).toBe(true);
  if (!first.ok) return;
  const read1 = await files.read(first.value.ref);
  expect(read1.ok).toBe(true);
  if (!read1.ok) return;
  expect(Array.from(read1.value.body)).toEqual(Array.from(v1));
  const conflict = await files.save({
    ref: first.value.ref,
    kind: 'doc',
    body: encode('bad'),
    baseHash: 'stale',
    privacy: 'private_no_train',
  });
  expect(conflict.ok).toBe(false);
  if (!conflict.ok) expect(conflict.error.code).toBe('CONFLICT');
  const second = await files.save({
    ref: first.value.ref,
    kind: 'doc',
    body: encode('# Updated'),
    baseHash: first.value.hash,
    privacy: 'private_no_train',
  });
  expect(second.ok).toBe(true);
  expect((await files.versions(read1.value.artifact.id)).rows.length).toBeGreaterThanOrEqual(2);
  const back = await files.goBack(read1.value.artifact.id, first.value.version);
  expect(back.ok).toBe(true);
  if (back.ok) {
    expect(back.value.hash).toBe(first.value.hash);
    expect(back.value.version).toBeGreaterThan(first.value.version);
  }
};

export const checkWorkStore = async (store: WorkStore): Promise<void> => {
  const task: Task = {
    id: TASK_A,
    title: 'Compare three venues',
    status: 'working',
    startedBy: { kind: 'person', id: USER_A },
    steps: [],
    results: [],
    notes: [],
    spentUsd: 0,
    createdAt: MORNING,
    updatedAt: MORNING,
  };
  expect((await store.tasks.put(task)).ok).toBe(true);
  const got = await store.tasks.get(TASK_A);
  expect(got.ok).toBe(true);
  if (got.ok) expect(got.value.title).toBe(task.title);
  expect((await store.tasks.list()).rows.some((row) => row.id === TASK_A)).toBe(true);
  expect((await store.tasks.remove(TASK_A)).ok).toBe(true);
  const gone = await store.tasks.get(TASK_A);
  expect(gone.ok).toBe(false);
  if (!gone.ok) expect(gone.error.code).toBe('NOT_FOUND');
};
