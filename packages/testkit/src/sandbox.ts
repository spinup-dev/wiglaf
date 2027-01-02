import type {
  ExecResult,
  HandId,
  HandInput,
  Lease,
  Millis,
  Result,
  SandboxDriver,
  ScreenPicture,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, encode, expectErr, expectOk, fail, NOW, ok, okVoid, sha256Hex } from './core.ts';
import { AGENT, HAND, WS } from './samples.ts';

type StoredFile = { body: Uint8Array; hash: string };
type Machine = {
  externalId: string;
  handId: HandId;
  state: 'starting' | 'running' | 'stopped';
  startedAt: Millis;
  epoch: number;
  files: Map<string, StoredFile>;
  execs: Map<string, ExecResult>;
};
type ProvisionSpec = Parameters<SandboxDriver['provision']>[0];
type ExecOpts = Parameters<SandboxDriver['exec']>[2];
type WatchOpts = { maxPerSecond: number; maxWidth: number; signal: AbortSignal };
type CloneResult = Result<{ externalId: string }[]>;

const exitOf = (command: string): number => {
  const match = /^exit (\d+)/.exec(command);
  return match ? Number(match[1]) : 0;
};

class SandboxFake implements SandboxDriver {
  readonly id = 'fake';
  known = new Map<string, Machine>();
  byHand = new Map<string, Machine>();
  snapshots = new Map<string, Map<string, StoredFile>>();
  snaps = 0;
  clones = 0;

  machineOf(lease: Lease): Machine | undefined {
    return this.known.get(lease.externalId);
  }

  leaseFailure(lease: Lease): Result<never> | null {
    const machine = this.machineOf(lease);
    if (!machine) return fail('NOT_FOUND', 'no machine');
    if (machine.epoch !== lease.epoch) return fail('STALE_LEASE', 'lease epoch is stale');
    return null;
  }

  filesOf(lease: Lease): Map<string, StoredFile> {
    return this.machineOf(lease)?.files ?? new Map<string, StoredFile>();
  }

  async provision(spec: ProvisionSpec): Promise<Result<{ externalId: string }>> {
    const existing = this.byHand.get(spec.handId);
    if (existing) return ok({ externalId: existing.externalId });
    const externalId = `sandbox-${spec.handId}`;
    const machine: Machine = {
      externalId,
      handId: spec.handId,
      state: 'starting',
      startedAt: NOW,
      epoch: 1,
      files: new Map(),
      execs: new Map(),
    };
    this.known.set(externalId, machine);
    this.byHand.set(spec.handId, machine);
    return ok({ externalId });
  }

  async start(lease: Lease): Promise<Result<void>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    const machine = this.machineOf(lease);
    if (machine) machine.state = 'running';
    return okVoid();
  }

  async exec(lease: Lease, command: string, opts: ExecOpts): Promise<Result<ExecResult>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    const machine = this.machineOf(lease);
    if (!machine) return fail('NOT_FOUND', 'no machine');
    const cached = machine.execs.get(opts.idempotencyKey);
    if (cached) return ok(cached);
    const stdout = command.startsWith('echo ') ? `${command.slice(5)}\n` : '';
    const result: ExecResult = { exitCode: exitOf(command), stdout, stderr: '' };
    if (stdout) opts.onOutput?.(stdout);
    machine.execs.set(opts.idempotencyKey, result);
    return ok(result);
  }

  async list(lease: Lease): Promise<Result<readonly { path: string; kind: 'file'; bytes: number }[]>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    const rows = [...this.filesOf(lease).entries()].map(([path, file]) => ({
      path,
      kind: 'file' as const,
      bytes: file.body.length,
    }));
    return ok(rows);
  }

  async read(lease: Lease, path: string): Promise<Result<{ body: Uint8Array; hash: string }>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    const file = this.filesOf(lease).get(path);
    return file ? ok({ body: file.body.slice(), hash: file.hash }) : fail('NOT_FOUND', `no file ${path}`);
  }

  async write(lease: Lease, path: string, body: Uint8Array, baseHash?: string): Promise<Result<{ hash: string }>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    const files = this.filesOf(lease);
    const current = files.get(path);
    if (baseHash !== undefined && baseHash !== current?.hash) {
      return fail('CONFLICT', 'base hash does not match', { current: { hash: current?.hash ?? '' } });
    }
    const hash = sha256Hex(body);
    files.set(path, { body: body.slice(), hash });
    return ok({ hash });
  }

  async remove(lease: Lease, path: string): Promise<Result<void>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    return this.filesOf(lease).delete(path) ? okVoid() : fail('NOT_FOUND', `no file ${path}`);
  }

  async load(lease: Lease): Promise<Result<{ cpuShare: number; memoryBytes: number; diskBytes: number; at: Millis }>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    return ok({ cpuShare: 0, memoryBytes: 0, diskBytes: 0, at: NOW });
  }

  async snapshot(lease: Lease): Promise<Result<{ snapshotId: string }>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    this.snaps += 1;
    const snapshotId = `snap-${this.snaps}`;
    this.snapshots.set(snapshotId, new Map([...this.filesOf(lease).entries()].map(([k, v]) => [k, { ...v }])));
    return ok({ snapshotId });
  }

  cloneOne(source: Map<string, StoredFile>): { externalId: string } {
    this.clones += 1;
    const externalId = `sandbox-clone-${this.clones}`;
    this.known.set(externalId, {
      externalId,
      handId: `hand-clone-${this.clones}` as HandId,
      state: 'starting',
      startedAt: NOW,
      epoch: 1,
      files: new Map(source),
      execs: new Map(),
    });
    return { externalId };
  }

  async clone(snapshotId: string, count: number): Promise<CloneResult> {
    const source = this.snapshots.get(snapshotId);
    if (!source) return fail('NOT_FOUND', 'no snapshot');
    return ok(Array.from({ length: count }, () => this.cloneOne(source)));
  }

  async *watch(_lease: Lease, opts: WatchOpts): AsyncGenerator<ScreenPicture> {
    if (opts.signal.aborted) return;
    await Promise.resolve();
    yield { n: 1, at: NOW, width: opts.maxWidth, height: 1, data: '' };
  }

  async input(_lease: Lease, _input: HandInput): Promise<Result<void>> {
    return okVoid();
  }

  async stop(lease: Lease): Promise<Result<void>> {
    const bad = this.leaseFailure(lease);
    if (bad) return bad;
    const machine = this.machineOf(lease);
    if (machine) machine.state = 'stopped';
    return okVoid();
  }

  async destroy(lease: Lease): Promise<Result<void>> {
    const machine = this.machineOf(lease);
    if (machine) {
      this.known.delete(machine.externalId);
      this.byHand.delete(machine.handId);
    }
    return okVoid();
  }

  async machines(): Promise<
    Result<
      readonly { externalId: string; handId: HandId; state: 'starting' | 'running' | 'stopped'; startedAt: Millis }[]
    >
  > {
    const rows = [...this.known.values()].map((m) => ({
      externalId: m.externalId,
      handId: m.handId,
      state: m.state,
      startedAt: m.startedAt,
    }));
    return ok(rows);
  }
}

export const fakeSandboxDriver = (): SandboxDriver => new SandboxFake();

export const sandboxDriverSuite: PortSuite<SandboxDriver> = async (make) => {
  const driver = await make();
  assert(driver.id.length > 0, 'SandboxDriver.id must be set');
  const spec = { handId: HAND, workspaceId: WS, agentId: AGENT, tier: 2 as const, egress: [] };
  const provisioned = expectOk(await driver.provision(spec), 'SandboxDriver.provision');
  const lease: Lease = { handId: HAND, epoch: 1, externalId: provisioned.externalId };
  expectOk(await driver.start(lease), 'SandboxDriver.start');
  const body = encode('hello sandbox');
  const written = expectOk(await driver.write(lease, 'notes.txt', body), 'SandboxDriver.write');
  const read = expectOk(await driver.read(lease, 'notes.txt'), 'SandboxDriver.read');
  assert(read.hash === written.hash, 'SandboxDriver.read must return the written hash');
  assert(read.body.length === body.length, 'SandboxDriver.read must return the bytes');
  expectErr(
    await driver.write(lease, 'notes.txt', encode('bad'), 'wrong-hash'),
    'CONFLICT',
    'SandboxDriver.write conflict',
  );
  expectOk(await driver.list(lease, '/'), 'SandboxDriver.list');
  expectOk(await driver.exec(lease, 'echo ok', { timeoutMs: 1000, idempotencyKey: 'suite-1' }), 'SandboxDriver.exec');
  expectOk(await driver.load(lease), 'SandboxDriver.load');
  const snap = expectOk(await driver.snapshot(lease), 'SandboxDriver.snapshot');
  if (driver.clone) expectOk(await driver.clone(snap.snapshotId, 1), 'SandboxDriver.clone');
  if (driver.watch) {
    const iterable = driver.watch(lease, { maxPerSecond: 1, maxWidth: 64, signal: new AbortController().signal });
    assert(typeof iterable[Symbol.asyncIterator] === 'function', 'SandboxDriver.watch must be async iterable');
  }
  if (driver.input)
    expectOk(await driver.input(lease, { kind: 'key', key: 'Enter', down: true }), 'SandboxDriver.input');
  expectOk(await driver.stop(lease), 'SandboxDriver.stop');
  expectOk(await driver.start(lease), 'SandboxDriver.start after stop');
  expectOk(await driver.remove(lease, 'notes.txt'), 'SandboxDriver.remove');
  expectErr(await driver.read(lease, 'notes.txt'), 'NOT_FOUND', 'SandboxDriver.read removed');
  expectOk(await driver.destroy(lease), 'SandboxDriver.destroy');
  expectErr(await driver.read(lease, 'notes.txt'), 'NOT_FOUND', 'SandboxDriver.read destroyed');
  expectOk(await driver.machines(), 'SandboxDriver.machines');
};
