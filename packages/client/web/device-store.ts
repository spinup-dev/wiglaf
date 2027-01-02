import type { DeviceStore } from '../domain/ports.ts';

const NAME = 'app';
const KEPT = 'kept';

const answered = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
const ended = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
const openDatabase = (): Promise<IDBDatabase> => {
  const request = indexedDB.open(NAME, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(KEPT);
  return answered(request);
};
/** Whatever another part of the app put away at this address may be the person's as well, such as a draft or a picture. */
const emptyTheRest = async (): Promise<void> => {
  localStorage.clear();
  sessionStorage.clear();
  // Only an address with https, or localhost, has caches.
  if (!('caches' in globalThis)) return;
  for (const name of await caches.keys()) await caches.delete(name);
};

/** What the client keeps, in the browser's own database. All tabs of this address share it. */
export const browserStore = (): DeviceStore => {
  let opening: Promise<IDBDatabase> | undefined;
  const database = async (): Promise<IDBDatabase> => {
    opening ??= openDatabase().then((db) => {
      const isGone = (): void => {
        opening = undefined;
      };
      db.onversionchange = () => {
        db.close();
        isGone();
      };
      db.onclose = isGone;
      return db;
    });
    try {
      return await opening;
    } catch (error) {
      opening = undefined;
      throw error;
    }
  };
  const reading = async (): Promise<IDBObjectStore> => (await database()).transaction(KEPT).objectStore(KEPT);
  const changing = async (change: (rows: IDBObjectStore) => void): Promise<void> => {
    const transaction = (await database()).transaction(KEPT, 'readwrite');
    change(transaction.objectStore(KEPT));
    await ended(transaction);
  };
  return {
    read: async (key) => (await answered<string | undefined>((await reading()).get(key))) ?? null,
    keys: async () => (await answered((await reading()).getAllKeys())).map(String),
    write: (changes) =>
      changing((rows) => {
        for (const [key, value] of Object.entries(changes))
          if (value === null) rows.delete(key);
          else rows.put(value, key);
      }),
    clear: async () => {
      await changing((rows) => rows.clear());
      await emptyTheRest();
    },
  };
};
