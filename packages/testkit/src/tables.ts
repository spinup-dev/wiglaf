import type { Kept, Seen } from '../../protocol/src/index.ts';
import { fail, ok, okVoid } from './core.ts';

type Row = { id: string };

const matches = <T extends Row>(row: T, filter: Partial<T> | undefined): boolean => {
  if (!filter) return true;
  const record = row as unknown as Record<string, unknown>;
  return Object.entries(filter).every(([key, value]) => record[key] === value);
};

const pageOf = <T>(
  rows: readonly T[],
  opts?: { limit: number; cursor?: string },
): { rows: readonly T[]; cursor?: string } => {
  const start = opts?.cursor ? Number(opts.cursor) : 0;
  const limit = opts?.limit ?? rows.length;
  const slice = rows.slice(start, start + limit);
  const next = start + limit < rows.length ? String(start + limit) : undefined;
  return next === undefined ? { rows: slice } : { rows: slice, cursor: next };
};

export const seenTable = <T extends Row, K extends string>(rows: Map<string, T>): Seen<T, K> => ({
  list: async (filter, opts) =>
    pageOf(
      [...rows.values()].filter((row) => matches(row, filter)),
      opts,
    ),
  get: async (id) => {
    const row = rows.get(String(id));
    return row === undefined ? fail('NOT_FOUND', `no row ${String(id)}`) : ok(row);
  },
});

export const keptTable = <T extends Row, K extends string>(rows: Map<string, T>): Kept<T, K> => ({
  ...seenTable<T, K>(rows),
  put: async (row) => {
    rows.set(row.id, row);
    return ok(row);
  },
  remove: async (id) => {
    if (!rows.delete(String(id))) return fail('NOT_FOUND', `no row ${String(id)}`);
    return okVoid();
  },
});
