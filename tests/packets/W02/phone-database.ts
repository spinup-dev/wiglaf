// The phone's database, as expo-sqlite gives it, over the SQLite of Node and in a file, so that a test can look at every byte of it.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { PhoneDatabase } from './built.ts';

export interface OpenPhoneDatabase extends PhoneDatabase {
  /** Everything in the file and in those beside it, as text. */
  bytes(): string;
  throwAway(): void;
}
export const phoneDatabase = (): OpenPhoneDatabase => {
  const folder = mkdtempSync(join(tmpdir(), 'w02-phone-'));
  const path = join(folder, 'app.db');
  const db = new DatabaseSync(path);
  // SQLite itself answers at once. The phone doesn't, so each answer comes a little later.
  const later = async <T>(work: () => T): Promise<T> => {
    await Promise.resolve();
    return work();
  };
  return {
    execAsync: (source) => later(() => db.exec(source)),
    runAsync: (source, params) => later(() => ({ changes: Number(db.prepare(source).run(...params).changes) })),
    getFirstAsync: <T>(source: string, params: readonly (string | number | null)[]) =>
      later(() => (db.prepare(source).get(...params) as T | undefined) ?? null),
    getAllAsync: <T>(source: string, params: readonly (string | number | null)[]) =>
      later(() => db.prepare(source).all(...params) as T[]),
    withTransactionAsync: async (task) => {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    bytes: () =>
      ['', '-wal', '-journal']
        .map((ending) => `${path}${ending}`)
        .filter(existsSync)
        .map((file) => readFileSync(file, 'utf8'))
        .join(''),
    throwAway: () => {
      db.close();
      rmSync(folder, { recursive: true, force: true });
    },
  };
};
