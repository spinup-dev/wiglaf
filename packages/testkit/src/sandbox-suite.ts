import type { Lease, SandboxDriver } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { encode } from './core.ts';
import { assert, expectBytes, expectErr, expectOk } from './expect.ts';
import { AGENT, HAND, HAND_B, WS } from './samples.ts';

const SPEC = { handId: HAND, workspaceId: WS, agentId: AGENT, tier: 2, egress: [] } as const;
const LIMITS = { timeoutMs: 5_000 };

const started = async (driver: SandboxDriver, handId = HAND, fromSnapshot?: string): Promise<Lease> => {
  const spec = { ...SPEC, handId, ...(fromSnapshot === undefined ? {} : { fromSnapshot }) };
  const { externalId } = expectOk(await driver.provision(spec), 'SandboxDriver.provision');
  const lease = { handId, epoch: 1, externalId };
  expectOk(await driver.start(lease), 'SandboxDriver.start');
  return lease;
};

const keepsFiles = async (driver: SandboxDriver, lease: Lease): Promise<void> => {
  const body = encode('hello sandbox');
  const written = expectOk(await driver.write(lease, 'docs/notes.txt', body), 'SandboxDriver.write');
  const read = expectOk(await driver.read(lease, 'docs/notes.txt'), 'SandboxDriver.read');
  assert(read.hash === written.hash, 'SandboxDriver.read must return the written hash');
  expectBytes(read.body, body, 'SandboxDriver.read');
  const clash = await driver.write(lease, 'docs/notes.txt', encode('bad'), '0'.repeat(64));
  expectErr(clash, 'CONFLICT', 'SandboxDriver.write on an old version');
  assert(!(await driver.write(lease, '../secret', body)).ok, 'SandboxDriver.write must stay in the work folder');
  const rows = expectOk(await driver.list(lease, 'docs'), 'SandboxDriver.list');
  assert(
    rows.some(({ path, bytes }) => path.endsWith('notes.txt') && bytes === body.length),
    'SandboxDriver.list must give the file with its size',
  );
  const load = expectOk(await driver.load(lease), 'SandboxDriver.load');
  assert(load.diskBytes >= body.length, 'SandboxDriver.load must count the files');
};

const runsOnce = async (driver: SandboxDriver, lease: Lease): Promise<void> => {
  const o = { ...LIMITS, idempotencyKey: 'suite-1' };
  const ran = expectOk(await driver.exec(lease, 'echo ok', o), 'SandboxDriver.exec');
  assert(ran.exitCode === 0 && ran.stdout.includes('ok'), 'SandboxDriver.exec must give the output');
  const failed = expectOk(
    await driver.exec(lease, 'exit 3', { ...o, idempotencyKey: 'suite-2' }),
    'SandboxDriver.exec',
  );
  assert(failed.exitCode === 3, 'SandboxDriver.exec must give the exit code');
  const stopped = await driver.exec(lease, 'echo ok', { ...o, idempotencyKey: 'suite-3', signal: AbortSignal.abort() });
  assert(!stopped.ok || stopped.value.stoppedBy === 'signal', 'SandboxDriver.exec must look at its signal');
};

const shows = async (driver: SandboxDriver, lease: Lease): Promise<void> => {
  const o = { maxPerSecond: 1, maxWidth: 64, signal: AbortSignal.abort() };
  for await (const _ of driver.watch?.(lease, o) ?? []) {
    throw new Error('SandboxDriver.watch must give nothing after the signal');
  }
  if (!driver.input) return;
  expectOk(await driver.input(lease, { kind: 'key', key: 'Enter', down: true }), 'SandboxDriver.input');
};

/** The short one, for every driver. The whole list is in contracts/suites.md, and F17 writes it. */
export const sandboxDriverSuite: PortSuite<SandboxDriver> = async (make) => {
  const driver = await make();
  assert(driver.id.length > 0, 'SandboxDriver.id must be set');
  const lease = await started(driver);
  await keepsFiles(driver, lease);
  await runsOnce(driver, lease);
  await shows(driver, lease);
  const { snapshotId } = expectOk(await driver.snapshot(lease), 'SandboxDriver.snapshot');
  if (driver.clone) expectOk(await driver.clone(snapshotId, 1), 'SandboxDriver.clone');
  const copy = await started(driver, HAND_B, snapshotId);
  expectOk(await driver.read(copy, 'docs/notes.txt'), 'SandboxDriver.read on a machine made from a copy');
  expectOk(await driver.stop(lease), 'SandboxDriver.stop');
  assert(!(await driver.read(lease, 'docs/notes.txt')).ok, 'SandboxDriver.read must not wake a stopped machine');
  const next = { ...lease, epoch: 2 };
  expectOk(await driver.start(next), 'SandboxDriver.start on the next lease');
  expectErr(await driver.remove(lease, 'docs/notes.txt'), 'STALE_LEASE', 'SandboxDriver.remove on an old lease');
  expectErr(await driver.destroy(lease), 'STALE_LEASE', 'SandboxDriver.destroy on an old lease');
  expectOk(await driver.remove(next, 'docs/notes.txt'), 'SandboxDriver.remove');
  expectErr(await driver.read(next, 'docs/notes.txt'), 'NOT_FOUND', 'SandboxDriver.read removed');
  expectOk(await driver.destroy(next), 'SandboxDriver.destroy');
  expectErr(await driver.read(next, 'docs/notes.txt'), 'NOT_FOUND', 'SandboxDriver.read destroyed');
  const known = expectOk(await driver.machines(), 'SandboxDriver.machines');
  assert(!known.some(({ externalId }) => externalId === lease.externalId), 'SandboxDriver.machines after destroy');
};
