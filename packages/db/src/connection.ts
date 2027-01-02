import type pg from 'pg';
import { withoutValues } from './faults.ts';
import { Turns } from './turns.ts';
import { within } from './within.ts';

const LONGEST_CLEANING_MS = 5_000;

// DISCARD ALL in its parts, but for three. Plans stay: Postgres makes them again for another role. Named statements stay,
// since pg remembers which ones a connection has. Their text stays too, so the connection goes when one was written with a
// value in it and not with $1: the pattern says what may stand there, not what may not. It also goes when anything
// temporary was made, because emptying that place costs more at every later cleaning than one new connection.
const CLEAN = `CLOSE ALL; SET SESSION AUTHORIZATION DEFAULT; RESET ALL; UNLISTEN *; SELECT pg_advisory_unlock_all(); DISCARD SEQUENCES;
SELECT pg_my_temp_schema() <> 0 OR EXISTS (SELECT FROM pg_catalog.pg_prepared_statements
  WHERE statement !~ '^(\\s|[A-Za-z_]\\w*|"[A-Za-z_]\\w*"|\\$\\d+|[][(),.;:*=<>])*$') AS keeps`;

// A lost connection also rejects the query that runs on it, and the pool drops it. Unheard, the event would end the process.
export const heardElsewhere = (): void => {};

type Statement = { readonly text: string; readonly values: readonly unknown[] };

const statementOf = ([first, second]: readonly unknown[]): Statement => {
  const config = typeof first === 'string' ? { text: first } : (first as { text: string; values?: unknown });
  const values = second ?? ('values' in config ? config.values : undefined);
  return { text: config.text, values: Array.isArray(values) ? values : [] };
};

const endsTransaction = (result: pg.QueryResult | readonly pg.QueryResult[], text: string): boolean => {
  const commands = [result].flat().map(({ command }) => command);
  return commands.includes('COMMIT') || (commands.includes('ROLLBACK') && !/\brollback\b[^;]*\bto\b/i.test(text));
};

/** A connection as one transaction sees it, from the pool and back. */
export class Borrowed {
  readonly turns = new Turns();
  /** For Drizzle. Each query waits for its turn. Once over it refuses, or a late one would run inside the next customer's transaction. */
  readonly client: pg.PoolClient;
  readonly #connection: pg.PoolClient;
  #lastCommand = '';
  #isLeft = false;

  constructor(connection: pg.PoolClient) {
    this.#connection = connection;
    connection.on('error', heardElsewhere);
    const query = (...args: readonly unknown[]): Promise<pg.QueryResult> => this.#query(args);
    this.client = new Proxy(connection, { get: (it, key) => (key === 'query' ? query : Reflect.get(it, key)) });
  }

  async #query(args: readonly unknown[]): Promise<pg.QueryResult> {
    for (let wait = this.turns.busy(); wait; wait = this.turns.busy()) await wait;
    const isWork = this.turns.isInside();
    const { text, values } = statementOf(args);
    try {
      const result: pg.QueryResult = await Reflect.apply(this.#connection.query, this.#connection, args);
      this.#lastCommand = result.command;
      if (isWork && endsTransaction(result, text)) this.#isLeft = true;
      return result;
    } catch (thrown) {
      throw withoutValues(thrown, text, values);
    }
  }

  /** Throws when what the work did isn't there, though nothing else said so. */
  assertSaved(): void {
    if (this.#isLeft) throw new Error('The work ended its own transaction, so nobody can say what was saved.');
    // After a statement that failed, Postgres answers COMMIT with a rollback and no error.
    if (this.#lastCommand !== 'COMMIT')
      throw new Error('A statement in this transaction failed, so nothing was saved.');
  }

  async #isClean(): Promise<boolean> {
    if (this.#connection.getTransactionStatus() !== 'I') return false;
    try {
      // It stands in line behind everything that was sent, so nothing can come after it.
      const answers = await within(LONGEST_CLEANING_MS, this.#connection.query(CLEAN), 'The cleaning took too long.');
      const keeps: unknown = [answers].flat().at(-1)?.rows[0]?.keeps;
      return keeps === false && this.#connection.getTransactionStatus() === 'I';
    } catch {
      // The work is saved or not by now, and that's what its caller hears. A connection that can't be cleaned is closed.
      return false;
    }
  }

  /** Back to the pool as if new, or closed. Nothing of this transaction is there for the next one. */
  async giveBack(): Promise<void> {
    this.turns.end();
    const isClean = await this.#isClean();
    this.#connection.off('error', heardElsewhere);
    this.#connection.release(!isClean);
  }
}
