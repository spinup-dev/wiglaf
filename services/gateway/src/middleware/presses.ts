// A press and its copies count once toward a limit.
import type { Caller, Clock, Result } from '@app/protocol';
import type { Counted, Limits } from './limits.ts';

/** As long as the longest limit that the API counts here. */
const REMEMBERED_MS = 3_600_000;

interface Press {
  readonly until: number;
  /** Kept before it's known, so that 50 copies at the same moment are one. */
  readonly may: Promise<Result<void>>;
}

export class Presses {
  readonly #limits: Limits;
  readonly #clock: Clock;
  readonly #known = new Map<string, Press>();

  constructor(limits: Limits, clock: Clock) {
    this.#limits = limits;
    this.#clock = clock;
  }

  /** A look has no key, and counts each time. */
  async look(caller: Caller): Promise<Result<void>> {
    return this.#limits.take('reads', caller.onBehalfOf);
  }

  /** `press` is its key and its address. */
  async press(limit: Counted, caller: Caller, press: string): Promise<Result<void>> {
    const now = this.#clock.now();
    this.#dropOld(now);
    const place = placeOf(caller, press);
    const known = this.#known.get(place);
    if (known) return known.may;
    const may = Promise.resolve(this.#limits.take(limit, caller.onBehalfOf));
    this.#known.set(place, { until: now + REMEMBERED_MS, may });
    const answer = await may;
    if (!answer.ok) this.forget(caller, press);
    return answer;
  }

  /** What came to nothing isn't a first one with copies. The next try with this key counts again. */
  forget(caller: Caller, press: string): void {
    this.#known.delete(placeOf(caller, press));
  }

  /** The oldest stand first, because each is kept equally long. */
  #dropOld(now: number): void {
    for (const [place, { until }] of this.#known) {
      if (until > now) return;
      this.#known.delete(place);
    }
  }
}

const placeOf = ({ workspaceId, onBehalfOf }: Caller, press: string): string => `${workspaceId} ${onBehalfOf} ${press}`;
