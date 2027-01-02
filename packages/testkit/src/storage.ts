import type { FileStore, WorkspaceId } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { encode, fail, ok, sha256Hex } from './core.ts';
import { assert, expectBytes, expectErr, expectOk } from './expect.ts';
import { WS, WS_B } from './samples.ts';

export const fakeFileStore = (): FileStore => {
  const stores = new Map<WorkspaceId, Map<string, Uint8Array>>();
  return {
    put: async (ws, body) => {
      const own = body.slice();
      const hash = await sha256Hex(own);
      const key = `${ws}/${hash}`;
      stores.set(ws, (stores.get(ws) ?? new Map()).set(key, own));
      return { key, hash };
    },
    get: async (ws, key) => {
      const body = stores.get(ws)?.get(key);
      return body === undefined ? fail('NOT_FOUND', `no file ${key}`) : ok(body.slice());
    },
    // The port has no Result here, so a link that may not be made is thrown.
    signedUrl: async (ws, key, ttlSeconds) => {
      if (!stores.get(ws)?.has(key)) throw new Error(`NOT_FOUND: no file ${key} in ${ws}`);
      return `https://files.fake/${key}?ttl=${ttlSeconds}`;
    },
    delete: async (ws, key) => {
      stores.get(ws)?.delete(key);
    },
    deleteAll: async (ws) => {
      const deleted = stores.get(ws)?.size ?? 0;
      stores.delete(ws);
      return { deleted };
    },
  };
};

const isRefused = (work: Promise<unknown>): Promise<boolean> =>
  work.then(
    () => false,
    () => true,
  );

export const fileStoreSuite: PortSuite<FileStore> = async (make) => {
  const store = await make();
  const body = encode('hello');
  const saved = await store.put(WS, body);
  expectBytes(expectOk(await store.get(WS, saved.key), 'FileStore.get'), body, 'FileStore.get');
  expectErr(await store.get(WS_B, saved.key), 'NOT_FOUND', 'FileStore.get other workspace');
  assert((await store.signedUrl(WS, saved.key, 60)).length > 0, 'FileStore.signedUrl must return a url');
  assert(await isRefused(store.signedUrl(WS_B, saved.key, 60)), 'FileStore.signedUrl must refuse another workspace');
  await store.delete(WS, saved.key);
  expectErr(await store.get(WS, saved.key), 'NOT_FOUND', 'FileStore.get deleted');
  const again = await store.put(WS, encode('again'));
  const other = await store.put(WS_B, encode('again'));
  const removed = await store.deleteAll(WS);
  assert(removed.deleted >= 1, 'FileStore.deleteAll must report deleted rows');
  expectErr(await store.get(WS, again.key), 'NOT_FOUND', 'FileStore.deleteAll removes');
  expectOk(await store.get(WS_B, other.key), 'FileStore.deleteAll must leave the others alone');
};
