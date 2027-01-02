import type { Control, HandFrame, HandId, Pictures, Takeover, UserId } from '../../protocol/src/index.ts';
import { LIVE } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectOk } from './expect.ts';
import { HAND, USER, USER_B } from './samples.ts';

export interface FakeControl extends Control {
  /** Who has the keys now. Nobody after the 30 minutes, although the helper still sees nothing. */
  holderOf(hand: HandId): UserId | undefined;
}

/** From the asking to the handing back the helper is blind. Time ends control and never gives the eyes back (BRW-3). */
export const fakeControl = (options: Timed = {}): FakeControl => {
  const now = nowOf(options);
  const all = new Map<Takeover['id'], Takeover>();
  const keep = (row: Takeover): Takeover => {
    all.set(row.id, row);
    return structuredClone(row);
  };
  /** An active one whose time is over has ended, whoever looks first. */
  const look = (row: Takeover | undefined): Takeover | undefined =>
    row?.state === 'active' && now() >= row.expiresAt ? keep({ ...row, state: 'expired' }) : row;
  const openOf = (hand: HandId): Takeover | undefined =>
    look([...all.values()].find(({ handId, state }) => handId === hand && state !== 'released'));
  return {
    ask: async (handId, reason) => {
      const open = openOf(handId);
      if (open) return ok(structuredClone(open));
      const id = `takeover-${all.size + 1}` as Takeover['id'];
      return ok(keep({ id, handId, state: 'asked', reason, expiresAt: now() + LIVE.controlMs, changed: [] }));
    },
    take: async (hand, user) => {
      const open = openOf(hand);
      if (!open) return fail('NOT_FOUND', 'nobody asked for this hand');
      if (open.state === 'active') {
        return open.heldBy === user ? ok(structuredClone(open)) : fail('CONFLICT', `${open.heldBy} has control`);
      }
      return ok(keep({ ...open, state: 'active', heldBy: user, expiresAt: now() + LIVE.controlMs }));
    },
    input: async (id, user) => {
      const row = look(all.get(id));
      if (!row) return fail('NOT_FOUND', 'takeover not found');
      if (row.heldBy !== user) return fail('NOT_ALLOWED', 'someone else has control');
      return row.state === 'active' ? okVoid() : fail('EXPIRED', `control is ${row.state}`);
    },
    handBack: async (id, user) => {
      const row = look(all.get(id));
      if (!row) return fail('NOT_FOUND', 'takeover not found');
      return row.heldBy === user ? ok(keep({ ...row, state: 'released' })) : fail('NOT_ALLOWED', 'not in control');
    },
    helperMayLook: async (hand) => openOf(hand) === undefined,
    holderOf: (hand) => {
      const open = openOf(hand);
      return open?.state === 'active' ? open.heldBy : undefined;
    },
  };
};

export const controlSuite: PortSuite<Control> = async (make) => {
  const control = await make();
  const keys = [{ kind: 'key', key: 'Enter', down: true }] as const;
  const mayLook = (): Promise<boolean> => control.helperMayLook(HAND);
  assert(await mayLook(), 'Control.helperMayLook must be true before anyone asks');
  expectOk(await control.ask(HAND, 'login'), 'Control.ask');
  assert(!(await mayLook()), 'Control.helperMayLook must be false while asked');
  const { id } = expectOk(await control.take(HAND, USER), 'Control.take');
  assert(!(await control.take(HAND, USER_B)).ok, 'Control.take must refuse a second person');
  expectOk(await control.input(id, USER, keys), 'Control.input');
  assert(!(await control.input(id, USER_B, keys)).ok, 'Control.input must refuse who has no control');
  assert(!(await control.handBack(id, USER_B)).ok, 'Control.handBack must refuse who has no control');
  assert(!(await mayLook()), 'Control.helperMayLook must be false while a person has control');
  const back = expectOk(await control.handBack(id, USER), 'Control.handBack');
  assert(back.state === 'released', 'Control.handBack must release');
  assert(await mayLook(), 'Control.helperMayLook must be true after release');
  assert(!(await control.input(id, USER, keys)).ok, 'Control.input must refuse keys after the handing back');
};

export interface PicturesOptions extends Timed {
  /** Who has control of a hand. In fakeDoors() it's the `control` of the same bag. Left out: nobody. */
  holderOf?: FakeControl['holderOf'];
}

/** One frame each time it's watched: the picture, or for everyone else that someone has control. */
export const fakePictures = (options: PicturesOptions = {}): Pictures => {
  const { holderOf = () => undefined } = options;
  const now = nowOf(options);
  return {
    watch: async function* (hand, user, width, signal): AsyncGenerator<HandFrame> {
      if (signal.aborted) return;
      const by = holderOf(hand);
      if (by !== undefined && by !== user) yield { kind: 'covered', by, at: now() };
      else yield { kind: 'picture', picture: { n: 1, at: now(), width, height: 1, data: '' } };
    },
    signal: async () => ok(null),
    keep: async () => {},
  };
};

export const picturesSuite: PortSuite<Pictures> = async (make) => {
  const pictures = await make();
  const stop = new AbortController();
  for await (const frame of pictures.watch(HAND, USER, 640, stop.signal)) {
    assert(frame.kind === 'picture', 'Pictures.watch must show a picture when nobody has control');
    stop.abort();
    break;
  }
  assert(stop.signal.aborted, 'Pictures.watch must give a frame');
  for await (const _ of pictures.watch(HAND, USER, 640, stop.signal)) {
    throw new Error('Pictures.watch must give nothing after the signal');
  }
  const signal = expectOk(await pictures.signal(HAND, USER, { kind: 'offer', sdp: 'fake-sdp' }), 'Pictures.signal');
  assert(signal === null || typeof signal === 'object', 'Pictures.signal must return a signal or null');
  await pictures.keep(HAND, 'step line');
};
