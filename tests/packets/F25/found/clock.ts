// Time for the tests, and Reanimated on it: nothing moves until a test says how many milliseconds went by.
// What withTiming reads and what it leaves alone is from react-native-reanimated 4.7.1, src/animation/timing.ts:
// a config has a duration, an easing and reduceMotion, and any other key, such as delay, has no effect.
type Played = { length: number; at: (ms: number) => number };
export type Anim = { play: (from: number) => Played; done?: (isFinished: boolean) => void };
type Timing = { duration?: number; easing?: (p: number) => number };
type Timer = { at: number; run: () => void; every?: number };

const FRAME = 4;
const isAnim = (x: unknown): x is Anim => typeof x === 'object' && x !== null && 'play' in x;

/** The curve of Easing.bezier, by halving. */
const bezier =
  (x1: number, y1: number, x2: number, y2: number) =>
  (p: number): number => {
    const along = (a: number, b: number, s: number): number =>
      3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
    let [low, high] = [0, 1];
    for (let round = 0; round < 30; round += 1) {
      const middle = (low + high) / 2;
      if (along(x1, x2, middle) < p) low = middle;
      else high = middle;
    }
    return p <= 0 ? 0 : p >= 1 ? 1 : along(y1, y2, low);
  };

export class Clock {
  now = 0;
  hasLessMotion = false;
  private timers = new Map<number, Timer>();
  private running = new Set<Shared>();
  private watching: (() => void)[] = [];
  private nextId = 1;

  /** Lets time go by. `settle` runs after each frame, so React can draw what changed. */
  pass(ms: number, settle: () => void): void {
    for (const end = this.now + ms; this.now < end; ) {
      this.now = Math.min(end, this.now + FRAME);
      for (const [id, timer] of [...this.timers]) this.ring(id, timer);
      for (const shared of [...this.running]) shared.finishIfOver();
      for (const look of this.watching) look();
      settle();
    }
  }

  private ring(id: number, timer: Timer): void {
    if (timer.at > this.now || !this.timers.has(id)) return;
    if (timer.every) timer.at += timer.every;
    else this.timers.delete(id);
    timer.run();
  }

  private after = (run: () => void, ms = 0): number => {
    const id = this.nextId;
    this.nextId += 1;
    this.timers.set(id, { at: this.now + ms, run });
    return id;
  };

  /** The timers a part finds as globals. */
  readonly globals = {
    setTimeout: this.after,
    clearTimeout: (id: number) => this.timers.delete(id),
    requestAnimationFrame: (run: (at: number) => void) => this.after(() => run(this.now), FRAME),
    Date: { now: (): number => this.now },
  };

  start(shared: Shared): void {
    this.running.add(shared);
  }

  stop(shared: Shared): void {
    this.running.delete(shared);
  }

  watch(look: () => void): void {
    this.watching.push(look);
  }

  private timing = (to: number, config: Timing = {}, done?: Anim['done']): Anim => {
    const length = this.hasLessMotion ? 0 : (config.duration ?? 300);
    const ease = config.easing ?? ((p: number) => p);
    const at = (from: number, ms: number): number => (ms >= length ? to : from + (to - from) * ease(ms / length));
    return { play: (from) => ({ length, at: (ms) => at(from, ms) }), ...(done ? { done } : {}) };
  };

  /** The moves of Reanimated. */
  readonly moves = {
    withTiming: this.timing,
    withSpring: (to: number, _config?: unknown, done?: Anim['done']) => this.timing(to, {}, done),
    withDelay: (wait: number, anim: Anim): Anim => ({
      ...anim,
      play: (from) => {
        const then = anim.play(from);
        return { length: wait + then.length, at: (ms) => (ms < wait ? from : then.at(ms - wait)) };
      },
    }),
    withSequence: (...anims: Anim[]): Anim => ({
      play: (from) => anims.reduce<Played>(joined, { length: 0, at: () => from }),
    }),
    withRepeat: (anim: Anim, times = 2): Anim => ({
      play: (from) => {
        const once = anim.play(from);
        return {
          length: times < 0 ? Number.POSITIVE_INFINITY : once.length * times,
          at: (ms) => once.at(ms % once.length),
        };
      },
    }),
    Easing: { bezier, linear: (p: number) => p },
  };
}

const joined = (before: Played, anim: Anim): Played => {
  const then = anim.play(before.at(before.length));
  return {
    length: before.length + then.length,
    at: (ms) => (ms < before.length ? before.at(ms) : then.at(ms - before.length)),
  };
};

/** A shared value of Reanimated: a number, or a number on its way. */
export class Shared {
  private clock: Clock;
  private still: number;
  private move?: Played & { since: number; done?: Anim['done'] };

  constructor(clock: Clock, first: number) {
    this.clock = clock;
    this.still = first;
  }

  get value(): number {
    return this.move ? this.move.at(Math.min(this.clock.now - this.move.since, this.move.length)) : this.still;
  }

  set value(next: number | Anim) {
    const from = this.value;
    const cut = this.move;
    delete this.move;
    this.clock.stop(this);
    cut?.done?.(false);
    this.still = from;
    if (!isAnim(next)) {
      this.still = next;
      return;
    }
    this.move = { ...next.play(from), since: this.clock.now, ...(next.done ? { done: next.done } : {}) };
    this.clock.start(this);
  }

  finishIfOver(): void {
    const move = this.move;
    if (!move || this.clock.now - move.since < move.length) return;
    this.still = move.at(move.length);
    delete this.move;
    this.clock.stop(this);
    move.done?.(true);
  }
}
