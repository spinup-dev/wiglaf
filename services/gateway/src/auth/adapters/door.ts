import { AsyncLocalStorage } from 'node:async_hooks';
import type { Db, DbTx } from '@app/db';

type Work<T> = (tx: DbTx) => Promise<T>;

/**
 * The one place that opens withSignIn(). Work that starts inside other work joins its transaction. So a whole sign-in is
 * saved in one go, and a door is never opened inside another one, where it would wait for a second connection.
 */
export class SignInDoor {
  readonly #db: Pick<Db, 'withSignIn'>;
  readonly #open = new AsyncLocalStorage<DbTx>();

  constructor(db: Pick<Db, 'withSignIn'>) {
    this.#db = db;
  }

  run<T>(work: Work<T>): Promise<T> {
    const tx = this.#open.getStore();
    if (tx) return work(tx);
    return this.#db.withSignIn((opened) => this.#open.run(opened, () => work(opened)));
  }

  readonly together = <T>(work: () => Promise<T>): Promise<T> => this.run(() => work());
}
