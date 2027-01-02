import type { Clock, IdSource, Millis } from '../../protocol/src/index.ts';
import { assert } from './expect.ts';

export interface FakeClock extends Clock {
  advance(ms: number): void;
  set(at: Millis): void;
}

export const fakeClock = (start: Millis = 0): FakeClock => {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
    set: (at) => {
      current = at;
    },
  };
};

export const fakeIdSource = (): IdSource => {
  let counter = 0;
  return {
    next: () => {
      counter += 1;
      return `fake-${String(counter).padStart(6, '0')}`;
    },
  };
};

/** Makes a fresh one of a port, looks whether it does what the port promises, and throws with the reason when it doesn't. */
export type PortSuite<T = unknown> = (make: () => T | Promise<T>) => Promise<void>;

/** A real one goes on between two looks, and the fake stands still. Neither goes back. */
export const clockSuite: PortSuite<Clock> = async (make) => {
  const clock = await make();
  const first = clock.now();
  assert(Number.isFinite(first), 'clock.now() must be a number');
  assert(clock.now() >= first, 'clock must never go back');
};

export const idSourceSuite: PortSuite<IdSource> = async (make) => {
  const source = await make();
  const ids = Array.from({ length: 100 }, () => source.next());
  assert(
    ids.every((id) => typeof id === 'string' && id.length > 0),
    'ids must be non-empty strings',
  );
  assert(new Set(ids).size === ids.length, 'ids must not repeat');
};
