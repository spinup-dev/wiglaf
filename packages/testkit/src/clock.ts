import type { Clock, IdSource, Millis } from '../../protocol/src/index.ts';
import { assert } from './core.ts';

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

export type PortSuite<T = unknown> = (make: () => T | Promise<T>) => Promise<void>;

export const clockSuite: PortSuite<Clock> = async (make) => {
  const clock = await make();
  const first = clock.now();
  assert(typeof first === 'number', 'clock.now() must be a number');
  assert(clock.now() === first, 'clock must stand still on its own');
};

export const idSourceSuite: PortSuite<IdSource> = async (make) => {
  const first = await make();
  const second = await make();
  const ids = [first.next(), first.next(), first.next()];
  assert(
    ids.every((id) => typeof id === 'string' && id.length > 0),
    'ids must be non-empty strings',
  );
  assert(new Set(ids).size === ids.length, 'ids must not repeat');
  assert(second.next() === ids[0], 'fresh id sources must be deterministic');
};
