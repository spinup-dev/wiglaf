import { canonicalize } from '../../protocol/src/index.ts';

export type Page = { limit: number; cursor?: string };
/** API-5: at most this many at once, also when more are asked for. */
const MOST = 100;

/** Rows in the order they came. They're copied on the way in and on the way out, as a database does, so nobody holds a row of it. */
export class Rows<T extends object> {
  readonly #rows = new Map<string, { n: number; row: T }>();
  #n = 0;

  constructor(start: Iterable<readonly [string, T]> = []) {
    for (const [key, row] of start) this.put(key, row);
  }

  put(key: string, row: T): T {
    const n = this.#rows.get(key)?.n ?? ++this.#n;
    this.#rows.set(key, { n, row: structuredClone(row) });
    return structuredClone(row);
  }

  get(key: string): T | undefined {
    return structuredClone(this.#rows.get(key)?.row);
  }

  remove(key: string): boolean {
    return this.#rows.delete(key);
  }

  all(wanted: (row: T) => boolean = () => true): T[] {
    return [...this.#rows.values()].filter(({ row }) => wanted(row)).map(({ row }) => structuredClone(row));
  }

  /** The cursor is the number of the last row given, so rows that come or go meanwhile are neither doubled nor skipped. */
  page(wanted: (row: T) => boolean, { limit, cursor }: Page = { limit: MOST }): { rows: T[]; cursor?: string } {
    const after = Number(cursor ?? 0);
    const rest = [...this.#rows.values()].filter(({ n, row }) => n > after && wanted(row)).sort((a, b) => a.n - b.n);
    const given = rest.slice(0, Math.max(1, Math.min(limit, MOST)));
    const last = given.at(-1);
    const rows = given.map(({ row }) => structuredClone(row));
    return last && rest.length > given.length ? { rows, cursor: String(last.n) } : { rows };
  }
}

/** Compared by what's in them, so a filter on `startedBy` works too. */
export const fits =
  <T extends object>(filter: Partial<T> = {}) =>
  (row: T): boolean =>
    Object.entries(filter).every(
      ([key, value]) => canonicalize(Reflect.get(row, key) ?? null) === canonicalize(value ?? null),
    );

/** Every word has to be there, wherever it stands. */
export const hasWords = (text: string, words: string): boolean => {
  const here = text.toLowerCase();
  return words
    .toLowerCase()
    .split(/\s+/)
    .every((word) => here.includes(word));
};
