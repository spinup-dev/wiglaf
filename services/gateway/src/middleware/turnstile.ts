// Only so many at the same time for one person. The others wait their turn.
export class Turnstile {
  readonly #most: number;
  readonly #inside = new Map<string, number>();
  readonly #waiting = new Map<string, (() => void)[]>();

  constructor(most: number) {
    this.#most = most;
  }

  async through<T>(who: string, work: () => Promise<T>): Promise<T> {
    await this.#enter(who);
    try {
      return await work();
    } finally {
      this.#leave(who);
    }
  }

  #enter(who: string): Promise<void> {
    const inside = this.#inside.get(who) ?? 0;
    if (inside < this.#most) {
      this.#inside.set(who, inside + 1);
      return Promise.resolve();
    }
    return new Promise((enter) => {
      this.#waiting.set(who, [...(this.#waiting.get(who) ?? []), enter]);
    });
  }

  /** Whoever waits longest takes the place, so the number inside stays as it is. */
  #leave(who: string): void {
    const [next, ...rest] = this.#waiting.get(who) ?? [];
    if (rest.length) this.#waiting.set(who, rest);
    else this.#waiting.delete(who);
    if (next) {
      next();
      return;
    }
    const left = (this.#inside.get(who) ?? 1) - 1;
    if (left) this.#inside.set(who, left);
    else this.#inside.delete(who);
  }
}
