import type { Kept, Seen } from '../../protocol/src/index.ts';
import { fail, ok, okVoid } from './core.ts';
import { fits, Rows } from './rows.ts';

type Row = { id: string };

export const rowsOf = <T extends Row>(start: readonly T[] = []): Rows<T> => new Rows(start.map((row) => [row.id, row]));

export const seenTable = <T extends Row, K extends string>(rows: Rows<T>): Seen<T, K> => ({
  list: async (filter, page) => rows.page(fits(filter), page),
  get: async (id) => {
    const row = rows.get(id);
    return row === undefined ? fail('NOT_FOUND', `no row ${id}`) : ok(row);
  },
});

export const keptTable = <T extends Row, K extends string>(rows: Rows<T>): Kept<T, K> => ({
  ...seenTable<T, K>(rows),
  put: async (row) => ok(rows.put(row.id, row)),
  remove: async (id) => (rows.remove(id) ? okVoid() : fail('NOT_FOUND', `no row ${id}`)),
});
