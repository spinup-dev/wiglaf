import type { DeviceStore } from '../domain/ports.ts';

type Param = string | number | null;
/** The part of expo-sqlite's SQLiteDatabase that's used here: what openDatabaseAsync() gives. */
export interface PhoneDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: readonly Param[]): Promise<{ changes: number }>;
  getFirstAsync<T>(source: string, params: readonly Param[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: readonly Param[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

// Without a log beside it, and with zeros over what was deleted, so that no letter stays in the file where a row was.
const MAKE = `
  PRAGMA journal_mode = DELETE;
  PRAGMA secure_delete = ON;
  CREATE TABLE IF NOT EXISTS kept (name TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL) WITHOUT ROWID;
`;
const PUT = 'INSERT INTO kept (name, value) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value';

/** What the client keeps, in the phone's own database. Each call waits for the one before it: one connection has one transaction at a time. */
export const phoneStore = (database: PhoneDatabase): DeviceStore => {
  let last: Promise<unknown> | undefined;
  const next = <T>(work: () => Promise<T>): Promise<T> => {
    const made = (last ?? Promise.resolve()).then(make).then(work);
    last = made.catch(() => undefined);
    return made;
  };
  let isMade = false;
  const make = async (): Promise<void> => {
    if (isMade) return;
    await database.execAsync(MAKE);
    isMade = true;
  };
  return {
    read: (key) =>
      next(
        async () =>
          (await database.getFirstAsync<{ value: string }>('SELECT value FROM kept WHERE name = ?', [key]))?.value ??
          null,
      ),
    write: (changes) =>
      next(() =>
        database.withTransactionAsync(async () => {
          for (const [name, value] of Object.entries(changes)) {
            if (value === null) await database.runAsync('DELETE FROM kept WHERE name = ?', [name]);
            else await database.runAsync(PUT, [name, value]);
          }
        }),
      ),
    keys: () =>
      next(async () =>
        (await database.getAllAsync<{ name: string }>('SELECT name FROM kept ORDER BY name', [])).map(
          ({ name }) => name,
        ),
      ),
    clear: () => next(() => database.execAsync('DELETE FROM kept; VACUUM;')),
  };
};
