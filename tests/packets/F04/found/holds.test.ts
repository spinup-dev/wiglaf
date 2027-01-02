// What was tried on the test kit, and held.
import { afterEach, expect, it, vi } from 'vitest';
import type { SandboxDriver } from '../../../../contracts/protocol/compute.ts';
import type { AgentId, HandId } from '../../../../contracts/protocol/ids.ts';
import type { Budget, FileStore, SpendFor, Vault } from '../../../../contracts/protocol/ports.ts';
import type { Files, WorkStore } from '../../../../contracts/protocol/services.ts';
import { findClock, openTestkit } from '../built.ts';
import { PORTS } from '../ports.ts';
import { AGENT, bytes, doors, fake, HAND, KAVERI, LANTERN, MEERA, MORNING, suiteOf, task, withChange } from './kit.ts';

afterEach(() => vi.unstubAllGlobals());

it.each(PORTS.map((port) => port.name))('%s needs no real time, no chance and no network', async (port) => {
  const never = (what: string) => () => {
    throw new Error(`The fake used ${what}`);
  };
  vi.stubGlobal('fetch', never('the network'));
  vi.stubGlobal('setTimeout', never('a real timer'));
  vi.stubGlobal('setInterval', never('a real timer'));
  vi.spyOn(Math, 'random').mockImplementation(never('chance'));
  vi.spyOn(Date, 'now').mockImplementation(never('the real time'));
  vi.spyOn(crypto, 'randomUUID').mockImplementation(never('chance'));
  // Wrapped and not changed, as the broken ones of suites.test.ts are, so those fail for their fault and not for the wrapping.
  await suiteOf(port)(() => withChange(fake<object>(port), {}));
});

it('moves a clock only when told, and each one alone', async () => {
  const make = findClock(await openTestkit());
  const [one, other] = [make(MORNING), make(MORNING)];
  one.advance(1_500);
  one.advance(0);
  expect([one.now(), other.now()]).toEqual([MORNING + 1_500, MORNING]);
  one.set(MORNING + 86_400_000);
  one.advance(1);
  expect(one.now()).toBe(MORNING + 86_400_001);
});

it('keeps the same bytes of two customers apart', async () => {
  const store = fake<FileStore>('FileStore');
  const [mine, theirs] = [await store.put(LANTERN, bytes('same')), await store.put(KAVERI, bytes('same'))];
  expect(await store.deleteAll(LANTERN)).toEqual({ deleted: 1 });
  expect((await store.get(LANTERN, mine.key)).ok).toBe(false);
  expect((await store.get(LANTERN, theirs.key)).ok).toBe(false);
  expect(await store.get(KAVERI, theirs.key)).toEqual({ ok: true, value: bytes('same') });
});

it('keeps the bytes of a file when the caller changes its own copy, going in and coming out', async () => {
  const files = fake<Files>('Files');
  const body = bytes('one');
  const saved = await files.save({ ref: null, kind: 'doc', body, privacy: 'private_no_train' });
  if (!saved.ok) throw new Error('The file must be saved');
  body[0] = 0;
  const read = await files.read(saved.value.ref);
  if (read.ok) read.value.body[0] = 0;
  const again = await files.read(saved.value.ref);
  expect(again.ok && again.value.body).toEqual(bytes('one'));
});

it('lets one of two writers through, and tells the other what is there', async () => {
  const files = fake<Files>('Files');
  const part = { kind: 'doc', privacy: 'private_no_train' } as const;
  const first = await files.save({ ...part, ref: null, body: bytes('one') });
  if (!first.ok) throw new Error('The file must be saved');
  const { ref, hash: baseHash } = first.value;
  const [two, three] = await Promise.all(
    ['two', 'three'].map((text) => files.save({ ...part, ref, baseHash, body: bytes(text) })),
  );
  expect(two?.ok).toBe(true);
  expect(three).toMatchObject({
    ok: false,
    error: { code: 'CONFLICT', current: { hash: two?.ok ? two.value.hash : '' } },
  });
});

it('takes a sign-in state once, also at the same moment, and for its own app only', async () => {
  const vault = fake<Vault>('Vault');
  const begin = async () => {
    const begun = await vault.begin({ ws: LANTERN, userId: MEERA, provider: 'google' });
    if (!begun.ok) throw new Error('The sign-in must begin');
    return begun.value.state;
  };
  const state = await begin();
  const done = await Promise.all([1, 2, 3].map(() => vault.finish({ provider: 'google', state, code: 'c' })));
  expect(done.filter((one) => one.ok)).toHaveLength(1);
  expect((await vault.finish({ provider: 'slack', state: await begin(), code: 'c' })).ok).toBe(false);
  expect((await vault.finish({ provider: 'google', state: 'made-up', code: 'c' })).ok).toBe(false);
});

const use: SpendFor = { personId: MEERA, agentId: AGENT as AgentId, kind: 'llm', dedupeKey: 'use-1' };
const spent = { usd: 0.1, units: 10, provider: 'fake' };
it('settles a hold once, and not after it was given back', async () => {
  const budget = fake<Budget>('Budget');
  const [one, other] = [await budget.hold(use, 0.1), await budget.hold({ ...use, dedupeKey: 'use-2' }, 0.1)];
  if (!one.ok || !other.ok) throw new Error('The money must be held');
  const both = await Promise.all([one.value.settle(spent), one.value.settle(spent)]);
  expect(both.map((answer) => answer.ok)).toEqual([true, false]);
  await other.value.free();
  expect((await other.value.settle(spent)).ok).toBe(false);
  expect((await other.value.extend()).ok).toBe(false);
  const broken = budget.within(use, 0.1, () => Promise.reject(new Error('The work broke')));
  await expect(broken).rejects.toThrow('The work broke');
});

it('makes one machine for one hand, and runs one key once', async () => {
  const driver = fake<SandboxDriver>('SandboxDriver');
  const spec = { handId: HAND, workspaceId: LANTERN, agentId: AGENT, tier: 2, egress: [] } as const;
  const [one, same] = await Promise.all([driver.provision(spec), driver.provision(spec)]);
  const other = await driver.provision({ ...spec, handId: 'hand-2' as HandId });
  if (!one.ok || !same.ok || !other.ok) throw new Error('The machines must start');
  expect(same.value.externalId).toBe(one.value.externalId);
  expect(other.value.externalId).not.toBe(one.value.externalId);
  const lease = { handId: HAND, epoch: 1, externalId: one.value.externalId };
  await driver.start(lease);
  const pieces: string[] = [];
  const o = { timeoutMs: 1000, idempotencyKey: 'key-1', onOutput: (piece: string) => pieces.push(piece) };
  const ran = await Promise.all([driver.exec(lease, 'echo hi', o), driver.exec(lease, 'echo hi', o)]);
  expect(ran[1]).toEqual(ran[0]);
  expect(pieces.join('')).toBe('hi\n');
  expect(await driver.exec(lease, 'exit 3', { ...o, idempotencyKey: 'key-2' })).toMatchObject({
    ok: true,
    value: { exitCode: 3 },
  });
});

it('pages through a table with nothing doubled while rows are added', async () => {
  const { tasks } = fake<WorkStore>('WorkStore');
  for (const id of ['a', 'b', 'c', 'd', 'e']) await tasks.put(task(id));
  const first = await tasks.list({ status: 'working' }, { limit: 2 });
  await tasks.put(task('f'));
  const seen = first.rows.map((row) => String(row.id));
  for (let { cursor } = first; cursor !== undefined; ) {
    const page = await tasks.list({ status: 'working' }, { limit: 2, cursor });
    seen.push(...page.rows.map((row) => String(row.id)));
    cursor = page.cursor;
  }
  expect(seen).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
});

it('shares nothing between two bags of doors', async () => {
  const [one, two] = [doors(), doors()];
  const saved = await one.files.save({ ref: null, kind: 'doc', body: bytes('one'), privacy: 'private_no_train' });
  const begun = await one.vault.begin({ ws: LANTERN, userId: MEERA, provider: 'google' });
  const kept = { scope: 'workspace', topic: 'venues', content: 'Sunlit halls', isGuess: false } as const;
  await one.memory.save({ ...kept, source: 'you_said_it', privacy: 'private_no_train' });
  if (!saved.ok || !begun.ok) throw new Error('The first bag must work');
  expect((await two.files.read(saved.value.ref)).ok).toBe(false);
  expect((await two.vault.finish({ provider: 'google', state: begun.value.state, code: 'c' })).ok).toBe(false);
  expect(await two.memory.find('halls', 5)).toEqual([]);
});
