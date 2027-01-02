import type { HandId, Lease, MachineLoad, Result, SandboxDriver, ScreenPicture } from '../../protocol/src/index.ts';
import { fail, inTurn, nowOf, ok, okVoid, type Timed } from './core.ts';
import { checkLease } from './lease.ts';
import { Disk, insideOf, Machine } from './machine.ts';

/** The machines of a provider, and the copies of their disks. */
class Farm {
  readonly #machines = new Map<string, Machine>();
  readonly #copies = new Map<string, Disk>();
  readonly now: () => number;
  #made = 0;

  constructor(now: () => number) {
    this.now = now;
  }

  make(handId: HandId | null, disk?: Disk): Machine {
    this.#made += 1;
    const hand = handId ?? (`hand-clone-${this.#made}` as HandId);
    const machine = new Machine({ externalId: `sandbox-${this.#made}`, handId: hand, startedAt: this.now(), disk });
    this.#machines.set(machine.externalId, machine);
    return machine;
  }

  all(): Machine[] {
    return [...this.#machines.values()];
  }

  /** The machine behind a lease, for who holds the newest number. */
  of(lease: Lease): Result<Machine> {
    const machine = this.#machines.get(lease.externalId);
    if (!machine) return fail('NOT_FOUND', 'no such machine');
    const held = checkLease(machine, lease);
    return held.ok ? ok(machine) : held;
  }

  /** SB-28: a call to a stopped machine gives an error, and doesn't start it. */
  running(lease: Lease): Result<Machine> {
    const machine = this.of(lease);
    return !machine.ok || machine.value.state === 'running' ? machine : fail('CONFLICT', 'the machine is not running');
  }

  remove(machine: Machine): void {
    this.#machines.delete(machine.externalId);
  }

  keep(disk: Disk): string {
    const id = `snap-${this.#copies.size + 1}`;
    this.#copies.set(id, new Disk(disk));
    return id;
  }

  copy(id: string): Result<Disk> {
    const disk = this.#copies.get(id);
    return disk ? ok(disk) : fail('NOT_FOUND', 'no such copy');
  }
}

type Life = 'provision' | 'start' | 'stop' | 'destroy' | 'machines';
type Copies = 'snapshot' | 'clone';

const filesOf = (farm: Farm): Pick<SandboxDriver, 'list' | 'read' | 'write' | 'remove' | 'load'> => {
  const turn = inTurn();
  const at = <T>(
    lease: Lease,
    path: string,
    work: (disk: Disk, inside: string) => Result<T> | Promise<Result<T>>,
  ): Promise<Result<T>> =>
    turn(async () => {
      const machine = farm.running(lease);
      if (!machine.ok) return machine;
      const inside = insideOf(path);
      return inside.ok ? work(machine.value.disk, inside.value) : inside;
    });
  return {
    list: (lease, path) => at(lease, path, (disk, inside) => disk.list(inside)),
    read: (lease, path) => at(lease, path, (disk, inside) => disk.read(inside)),
    write: (lease, path, body, baseHash) => {
      const own = body.slice();
      return at(lease, path, (disk, inside) => disk.write(inside, own, baseHash));
    },
    remove: (lease, path) => at(lease, path, (disk, inside) => disk.remove(inside)),
    load: (lease) =>
      at(lease, '.', (disk) => {
        const load: MachineLoad = { cpuShare: 0, memoryBytes: 0, diskBytes: disk.bytes, at: farm.now() };
        return ok(load);
      }),
  };
};

const lifeOf = (farm: Farm): Pick<SandboxDriver, Life> => ({
  /** The hand's id is the key. After destroy() the same hand gets a new machine. */
  provision: async ({ handId, fromSnapshot }) => {
    const there = farm.all().find((machine) => machine.handId === handId);
    if (there) return ok({ externalId: there.externalId });
    const copy = fromSnapshot === undefined ? undefined : farm.copy(fromSnapshot);
    if (copy?.ok === false) return copy;
    return ok({ externalId: farm.make(handId, copy?.value).externalId });
  },
  start: async (lease) => {
    const machine = farm.of(lease);
    if (!machine.ok) return machine;
    machine.value.state = 'running';
    return okVoid();
  },
  stop: async (lease) => {
    const machine = farm.of(lease);
    if (!machine.ok) return machine;
    machine.value.state = 'stopped';
    return okVoid();
  },
  /** SB-29: a second time succeeds too. */
  destroy: async (lease) => {
    const machine = farm.of(lease);
    if (machine.ok) farm.remove(machine.value);
    return machine.ok || machine.error.code === 'NOT_FOUND' ? okVoid() : machine;
  },
  machines: async () =>
    ok(farm.all().map(({ externalId, handId, state, startedAt }) => ({ externalId, handId, state, startedAt }))),
});

const copiesOf = (farm: Farm): Required<Pick<SandboxDriver, Copies>> => ({
  snapshot: async (lease) => {
    const machine = farm.running(lease);
    return machine.ok ? ok({ snapshotId: farm.keep(machine.value.disk) }) : machine;
  },
  clone: async (id, count) => {
    const copy = farm.copy(id);
    if (!copy.ok) return copy;
    return ok(Array.from({ length: count }, () => ({ externalId: farm.make(null, copy.value).externalId })));
  },
});

/** Rented computers in the memory. Each has files, and a shell that knows `echo`, `exit` and `sleep`. */
export const fakeSandboxDriver = (options: Timed = {}): SandboxDriver => {
  const farm = new Farm(nowOf(options));
  return {
    id: 'fake',
    ...lifeOf(farm),
    ...filesOf(farm),
    ...copiesOf(farm),
    exec: async (lease, command, { idempotencyKey, ...o }) => {
      const machine = farm.running(lease);
      return machine.ok ? machine.value.exec(command, idempotencyKey, o) : machine;
    },
    /** The port gives no Result here, so who may not look gets no picture. */
    watch: async function* (lease, { maxWidth, signal }): AsyncGenerator<ScreenPicture> {
      if (signal.aborted || !farm.running(lease).ok) return;
      yield { n: 1, at: farm.now(), width: maxWidth, height: 1, data: '' };
    },
    input: async (lease) => {
      const machine = farm.running(lease);
      return machine.ok ? okVoid() : machine;
    },
  };
};
