// The process that can die, and the time that only moves when a test says so.
import { performance } from 'node:perf_hooks';
import { expect, vi } from 'vitest';

export const SECOND = 1_000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** January 5, 2027, 9:10 AM in Kolkata. */
export const MORNING = Date.UTC(2027, 0, 5, 3, 40);

const never = <T>(): Promise<T> => new Promise<T>(() => {});

/** One life of the process. Every call to a door goes through use(). Once it's cut, nothing happens any more and nothing answers. */
export class Power {
  /** The name of each call that happened, in order. */
  readonly calls: string[] = [];
  isCut = false;
  private dies: (what: string) => boolean = () => false;
  private readonly onCut: () => void;

  constructor(onCut: () => void) {
    this.onCut = onCut;
  }

  /** Dies just before the nth call from now. Every place where a crash can leave something behind lies between two calls. */
  dieAtCall(n: number): void {
    let left = n;
    this.dies = () => {
      left -= 1;
      return left <= 0;
    };
  }

  /** Dies just before the next call with this name. */
  dieBefore(name: string): void {
    this.dies = (what) => what === name;
  }

  cut(): void {
    if (this.isCut) return;
    this.isCut = true;
    this.onCut();
  }

  async use<T>(what: string, work: () => T | Promise<T>): Promise<T> {
    if (!this.isCut && this.dies(what)) this.cut();
    if (this.isCut) return never<T>();
    this.calls.push(what);
    try {
      const value = await work();
      return this.isCut ? await never<T>() : value;
    } catch (error) {
      return this.isCut ? never<T>() : Promise.reject(error);
    }
  }
}

/** setImmediate stays real, so that work which only waits for other work can get on while the time stands still. */
export const holdTime = (at: number = MORNING): void => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], now: at });
};

const ROUNDS = 100;
const TURN_ENDS_AFTER = 2 * MINUTE;
/** Lets everything run that doesn't wait for time. */
export const settle = async (): Promise<void> => {
  for (let i = 0; i < ROUNDS; i += 1) await new Promise((done) => setImmediate(done));
};

/** Until it's so. The time moves only when nothing else gets on, such as a pause before another try, and by 2 minutes at most.
 *  The real 20 seconds are never waited for: they only end a test that would hang. */
export const until = async (what: string, isSo: () => boolean, realMs = 20_000): Promise<void> => {
  const from = Date.now();
  const giveUp = performance.now() + realMs;
  while (!isSo()) {
    for (let i = 0; i < ROUNDS && !isSo(); i += 1) await new Promise((done) => setImmediate(done));
    if (isSo()) return;
    if (performance.now() > giveUp || Date.now() - from >= TURN_ENDS_AFTER) break;
    await vi.advanceTimersByTimeAsync(SECOND / 10);
  }
  expect(isSo(), `it never came to this: ${what}`).toBe(true);
};

/** Moves the time on, and tells how long it took until it was so. Infinity when it wasn't within `ms`. */
export const timeUntil = async (ms: number, isSo: () => boolean): Promise<number> => {
  const from = Date.now();
  await settle();
  while (!isSo() && Date.now() - from < ms) {
    await vi.advanceTimersByTimeAsync(Math.min(ms / 20, ms - (Date.now() - from)));
    await settle();
  }
  return isSo() ? Date.now() - from : Number.POSITIVE_INFINITY;
};

/** Something that takes this long on the held clock. */
export const takes = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
