import { AsyncLocalStorage } from 'node:async_hooks';
import { within } from './within.ts';

/** A transaction, or one inside it. */
type Span = {
  readonly of: Turns;
  readonly around: Span | undefined;
  isOpen: boolean;
  /** Settles when the transaction that's open inside this one has ended. */
  inner: Promise<void> | undefined;
};

const here = new AsyncLocalStorage<Span>();
const LONGEST_WAIT_MS = 30_000;
const OVER = 'This transaction is over. Await every query inside the function that opened it.';
const STUCK = `Waited ${LONGEST_WAIT_MS} ms for an inner transaction to end. Does it wait for a query that began outside it?`;

/**
 * Who may send on one connection now. A connection has one line of savepoints: whatever is sent while an inner transaction
 * is open belongs to that one, and goes when it fails. So what stands beside it waits until it has ended. Which transaction
 * a query stands in is told by where it's called, not by which `tx` it's called on.
 */
export class Turns {
  readonly #whole: Span = { of: this, around: here.getStore(), isOpen: true, inner: undefined };
  #isOver = false;

  #mine(): Span | undefined {
    let span = here.getStore();
    while (span && span.of !== this) span = span.around;
    return span;
  }

  /** True for the work, false for the BEGIN and COMMIT around it. */
  isInside(): boolean {
    return this.#mine() !== undefined;
  }

  /** What to wait for before sending. Nothing: send at once, before anyone else can. */
  busy(): Promise<void> | undefined {
    const mine = this.#mine();
    const { inner } = mine ?? this.#whole;
    if (this.#isOver || mine?.isOpen === false) throw new Error(OVER);
    return inner && within(LONGEST_WAIT_MS, inner, STUCK);
  }

  async whole<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await here.run(this.#whole, work);
    } finally {
      this.#whole.isOpen = false;
    }
  }

  async inner<T>(work: () => Promise<T>): Promise<T> {
    for (let wait = this.busy(); wait; wait = this.busy()) await wait;
    const around = this.#mine() ?? this.#whole;
    const span: Span = { of: this, around, isOpen: true, inner: undefined };
    const { promise, resolve } = Promise.withResolvers<void>();
    around.inner = promise;
    try {
      return await here.run(span, work);
    } finally {
      span.isOpen = false;
      around.inner = undefined;
      resolve();
    }
  }

  end(): void {
    this.#isOver = true;
  }
}
