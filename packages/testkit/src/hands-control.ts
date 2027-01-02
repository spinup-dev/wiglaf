import type {
  ActorKey,
  Control,
  HandFrame,
  HandId,
  HandInput,
  Hands,
  Lease,
  Need,
  Pictures,
  Takeover,
  UserId,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, expectOk, fail, NOW, ok, okVoid } from './core.ts';
import { HAND, sampleActorKey, USER } from './samples.ts';

export const fakeHands = (): Hands => {
  let seq = 0;
  const hands = new Map<string, { lease: Lease; state: 'running' | 'stopped' }>();
  const opened = (handId: HandId): Lease => {
    const lease: Lease = { handId, epoch: 1, externalId: `sandbox-${handId}` };
    hands.set(handId, { lease, state: 'running' });
    return lease;
  };
  return {
    pickTier: (need: Need) => {
      if (need.keepsFiles || need.repo) return 2;
      if (need.network) return 1;
      return 0;
    },
    take: async () => {
      seq += 1;
      return ok(opened(`hand-${seq}` as HandId));
    },
    again: async (hand) => {
      const found = hands.get(hand);
      return ok(found ? found.lease : opened(hand));
    },
    handOver: async (lease, _to: ActorKey) => {
      const base = hands.get(lease.handId)?.lease ?? lease;
      const next: Lease = { ...base, epoch: base.epoch + 1 };
      hands.set(base.handId, { lease: next, state: 'running' });
      return ok(next);
    },
    used: async (lease) => {
      const found = hands.get(lease.handId);
      if (!found || found.lease.epoch !== lease.epoch) return fail('NOT_FOUND', 'hand not found');
      return okVoid();
    },
    stop: async (hand) => {
      const found = hands.get(hand);
      if (!found) return fail('NOT_FOUND', 'hand not found');
      hands.set(hand, { ...found, state: 'stopped' });
      return okVoid();
    },
    destroy: async (hand) => {
      if (!hands.delete(hand)) return fail('NOT_FOUND', 'hand not found');
      return okVoid();
    },
    sweep: async () => ({ strays: 0, stopped: 0 }),
  };
};

export const handsSuite: PortSuite<Hands> = async (make) => {
  const hands = await make();
  assert(hands.pickTier({ keepsFiles: true, network: false, repo: true }) >= 2, 'Hands.pickTier');
  const by = sampleActorKey();
  const taken = expectOk(await hands.take({ kind: 'sandbox_t1', by }), 'Hands.take');
  const again = expectOk(await hands.again(taken.handId, by), 'Hands.again');
  assert(again.handId === taken.handId, 'Hands.again must return the same hand');
  const handed = expectOk(await hands.handOver(taken, by), 'Hands.handOver');
  assert(handed.epoch > taken.epoch, 'Hands.handOver must raise the epoch');
  expectOk(await hands.used(handed), 'Hands.used');
  expectOk(await hands.stop(taken.handId), 'Hands.stop');
  expectOk(await hands.destroy(taken.handId), 'Hands.destroy');
  const swept = await hands.sweep();
  assert(typeof swept.strays === 'number' && typeof swept.stopped === 'number', 'Hands.sweep shape');
};

export const fakeControl = (): Control => {
  let seq = 0;
  const takeovers = new Map<string, Takeover>();
  const current = (hand: HandId): Takeover | undefined =>
    [...takeovers.values()].find((t) => t.handId === hand && (t.state === 'asked' || t.state === 'active'));
  return {
    ask: async (hand, reason) => {
      seq += 1;
      const made: Takeover = {
        id: `takeover-${seq}` as Takeover['id'],
        handId: hand,
        state: 'asked',
        reason,
        expiresAt: NOW + 30 * 60_000,
        changed: [],
      };
      takeovers.set(made.id, made);
      return ok(made);
    },
    take: async (hand, user) => {
      const found = current(hand);
      if (!found) return fail('NOT_FOUND', 'no takeover was asked');
      const active: Takeover = { ...found, state: 'active', heldBy: user };
      takeovers.set(active.id, active);
      return ok(active);
    },
    input: async (id, user, input) => {
      const found = takeovers.get(id);
      if (!found) return fail('NOT_FOUND', 'takeover not found');
      if (found.state !== 'active' || found.heldBy !== user) return fail('NOT_ALLOWED', 'not your takeover');
      void input;
      return okVoid();
    },
    handBack: async (id, user, note) => {
      const found = takeovers.get(id);
      if (!found) return fail('NOT_FOUND', 'takeover not found');
      void note;
      const released: Takeover = { ...found, state: 'released', heldBy: user };
      takeovers.set(id, released);
      return ok(released);
    },
    helperMayLook: async (hand) => current(hand) === undefined,
  };
};

const sampleInput = (): HandInput => ({ kind: 'key', key: 'Enter', down: true });

export const controlSuite: PortSuite<Control> = async (make) => {
  const control = await make();
  const asked = expectOk(await control.ask(HAND, 'login'), 'Control.ask');
  assert(!(await control.helperMayLook(HAND)), 'Control.helperMayLook must be false while asked');
  const taken = expectOk(await control.take(HAND, USER), 'Control.take');
  expectOk(await control.input(taken.id, USER, [sampleInput()]), 'Control.input');
  const back = expectOk(await control.handBack(taken.id, USER), 'Control.handBack');
  assert(back.state === 'released', 'Control.handBack must release');
  assert(await control.helperMayLook(HAND), 'Control.helperMayLook must be true after release');
  void asked;
};

export const fakePictures = (): Pictures => ({
  watch: async function* (_hand: HandId, user: UserId, _width: number, signal: AbortSignal): AsyncGenerator<HandFrame> {
    if (signal.aborted) return;
    await Promise.resolve();
    yield { kind: 'covered', by: user, at: NOW };
  },
  signal: async () => ok(null),
  keep: async () => {},
});

export const picturesSuite: PortSuite<Pictures> = async (make) => {
  const pictures = await make();
  const controller = new AbortController();
  controller.abort();
  const iterable = pictures.watch(HAND, USER, 640, controller.signal);
  assert(typeof iterable[Symbol.asyncIterator] === 'function', 'Pictures.watch must be async iterable');
  const signal = expectOk(await pictures.signal(HAND, USER, { kind: 'offer', sdp: 'fake-sdp' }), 'Pictures.signal');
  assert(signal === null || typeof signal === 'object', 'Pictures.signal must return a signal or null');
  await pictures.keep(HAND, 'step line');
};
