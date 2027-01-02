import type { ActorKey, HandId, Hands, Lease, Need, Result, SandboxTier } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, MINUTE, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { AGENT, sampleActorKey, WS_B } from './samples.ts';

type Hand = { lease: Lease; holder: ActorKey; state: 'running' | 'stopped'; usedAt: number };
/** SBX-5: nothing runs on for longer than this after its last use. */
const IDLE = 2 * MINUTE;
const isSame = (a: ActorKey, b: ActorKey): boolean => a.join('\0') === b.join('\0');

/** INV-9: the cheapest level that can do it. */
export const pickTier = ({ keepsFiles, network, repo, windows, graphics }: Need): SandboxTier => {
  if (windows || graphics) return 3;
  if (keepsFiles || repo) return 2;
  return network ? 1 : 0;
};

/** The rows of hands. Each has one lease at a time, and its number goes up when someone else gets it. */
class HandRows {
  readonly #rows = new Map<HandId, Hand>();
  readonly #now: () => number;
  #made = 0;

  constructor(now: () => number) {
    this.#now = now;
  }

  make(holder: ActorKey): Lease {
    this.#made += 1;
    const handId = `hand-${this.#made}` as HandId;
    return this.#give({ handId, epoch: 1, externalId: `sandbox-${handId}` }, holder);
  }

  #give(lease: Lease, holder: ActorKey): Lease {
    this.#rows.set(lease.handId, { lease, holder, state: 'running', usedAt: this.#now() });
    return { ...lease };
  }

  /** The row, for someone of its own workspace. Nobody else learns that it's there. */
  of(id: HandId, by?: ActorKey): Result<Hand> {
    const row = this.#rows.get(id);
    const isTheirs = by === undefined || row?.holder[1] === by[1];
    return row && isTheirs ? ok(row) : fail('NOT_FOUND', 'no such hand, or not theirs');
  }

  held(lease: Lease): Result<Hand> {
    const row = this.of(lease.handId);
    if (!row.ok || row.value.lease.epoch === lease.epoch) return row;
    return fail('STALE_LEASE', 'someone else has it now');
  }

  /** To the same holder it's the same lease again. To another one it's a new one, so the old one is refused. */
  again({ lease, holder }: Hand, by: ActorKey): Lease {
    return isSame(holder, by) ? this.#give(lease, by) : this.pass(lease, by);
  }

  pass(lease: Lease, to: ActorKey): Lease {
    return this.#give({ ...lease, epoch: lease.epoch + 1 }, to);
  }

  remove(id: HandId): boolean {
    return this.#rows.delete(id);
  }

  stopIdle(): number {
    const idle = [...this.#rows.values()].filter((row) => row.state === 'running' && this.#now() - row.usedAt > IDLE);
    for (const row of idle) row.state = 'stopped';
    return idle.length;
  }

  use(row: Hand): void {
    row.usedAt = this.#now();
  }
}

export const fakeHands = (options: Timed = {}): Hands => {
  const rows = new HandRows(nowOf(options));
  return {
    pickTier,
    take: async ({ by }) => ok(rows.make(by)),
    again: async (id, by) => {
      const row = rows.of(id, by);
      return row.ok ? ok(rows.again(row.value, by)) : row;
    },
    handOver: async (lease, to) => {
      const held = rows.held(lease);
      if (!held.ok) return held;
      const theirs = rows.of(lease.handId, to);
      return theirs.ok ? ok(rows.pass(theirs.value.lease, to)) : theirs;
    },
    used: async (lease) => {
      const held = rows.held(lease);
      if (!held.ok) return held;
      rows.use(held.value);
      return okVoid();
    },
    stop: async (id) => {
      const row = rows.of(id);
      if (!row.ok) return row;
      row.value.state = 'stopped';
      return okVoid();
    },
    destroy: async (id) => (rows.remove(id) ? okVoid() : fail('NOT_FOUND', 'no such hand')),
    sweep: async () => ({ strays: 0, stopped: rows.stopIdle() }),
  };
};

export const handsSuite: PortSuite<Hands> = async (make) => {
  const hands = await make();
  const need = { keepsFiles: false, network: false, repo: false };
  assert(hands.pickTier({ ...need, keepsFiles: true, repo: true }) === 2, 'Hands.pickTier for a repo');
  assert(hands.pickTier({ ...need, windows: true }) === 3, 'Hands.pickTier for Windows');
  const by = sampleActorKey();
  const taken = expectOk(await hands.take({ kind: 'sandbox_t1', by }), 'Hands.take');
  const again = expectOk(await hands.again(taken.handId, by), 'Hands.again');
  assert(again.handId === taken.handId, 'Hands.again must return the same hand');
  const handed = expectOk(await hands.handOver(again, by), 'Hands.handOver');
  assert(handed.epoch > taken.epoch, 'Hands.handOver must raise the epoch');
  expectOk(await hands.used(handed), 'Hands.used');
  expectErr(await hands.used(taken), 'STALE_LEASE', 'Hands.used on an old lease');
  expectErr(await hands.handOver(taken, by), 'STALE_LEASE', 'Hands.handOver on an old lease');
  expectErr(await hands.again(taken.handId, ['agent', WS_B, AGENT]), 'NOT_FOUND', 'Hands.again from another workspace');
  expectOk(await hands.stop(taken.handId), 'Hands.stop');
  expectOk(await hands.destroy(taken.handId), 'Hands.destroy');
  expectErr(await hands.again(taken.handId, by), 'NOT_FOUND', 'Hands.again after destroy');
  const swept = await hands.sweep();
  assert(typeof swept.strays === 'number' && typeof swept.stopped === 'number', 'Hands.sweep shape');
};
