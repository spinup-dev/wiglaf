// The limits for everyone of SPEC.md 5.2. The numbers are in limits.json, and nowhere else.
import type { Clock, Result } from '@app/protocol';
import numbers from './limits.json' with { type: 'json' };

/** What is counted over a time, one for each row of the table. */
export type Counted = keyof typeof numbers.counted;
/** What may be there at the same time. */
export type AtOnce = keyof typeof numbers.atOnce;

export interface Limits {
  /** Counts one for `who`: a person, a key, a linked chat or a network. Over the number it's RATE_LIMITED with retryAt, and isn't counted. */
  take(limit: Counted, who: string): Result<void> | Promise<Result<void>>;
  /** May there be one more, when `already` are there? Nobody knows when one of them ends, so a no has no retryAt. */
  fits(limit: AtOnce, already: number): Result<void> | Promise<Result<void>>;
}

const SWEEP_EVERY_MS = 60_000;

/** The moments of the last minute, hour or day. So no edge of a clock's minute lets twice as many through. */
class Windows {
  readonly #clock: Clock;
  readonly #moments = new Map<string, { limit: Counted; at: number[] }>();
  #sweptAt: number;

  constructor(clock: Clock) {
    this.#clock = clock;
    this.#sweptAt = clock.now();
  }

  take(limit: Counted, who: string): Result<void> {
    const now = this.#clock.now();
    this.#sweep(now);
    const { most, overMs } = numbers.counted[limit];
    const place = `${limit} ${who}`;
    const at = (this.#moments.get(place)?.at ?? []).filter((moment) => moment > now - overMs);
    const oldest = at[0];
    if (at.length >= most && oldest !== undefined) {
      return { ok: false, error: { code: 'RATE_LIMITED', detail: `over ${limit}`, retryAt: oldest + overMs } };
    }
    this.#moments.set(place, { limit, at: [...at, now] });
    return { ok: true, value: undefined };
  }

  /** Forgets everyone who has been quiet for long enough, or the list would only ever grow. */
  #sweep(now: number): void {
    if (now - this.#sweptAt < SWEEP_EVERY_MS) return;
    this.#sweptAt = now;
    for (const [place, { limit, at }] of this.#moments) {
      if ((at.at(-1) ?? 0) <= now - numbers.counted[limit].overMs) this.#moments.delete(place);
    }
  }
}

/** One counter for each running gateway. Whoever counts something of the table takes this one. */
export const createLimits = ({ clock }: { clock: Clock }): Limits => {
  const windows = new Windows(clock);
  return {
    take: (limit, who) => windows.take(limit, who),
    fits: (limit, already) =>
      already < numbers.atOnce[limit]
        ? { ok: true, value: undefined }
        : { ok: false, error: { code: 'RATE_LIMITED', detail: `as many ${limit} as there may be` } },
  };
};
