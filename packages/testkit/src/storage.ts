import type { Audit, FileStore, Ref, SearchIndex, WorkspaceId } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { expectErr, expectOk, fail, ok, sha256Hex } from './core.ts';
import { AGENT, USER, WS, WS_B } from './samples.ts';

export const fakeFileStore = (): FileStore => {
  const stores = new Map<string, Map<string, Uint8Array>>();
  const bucket = (ws: WorkspaceId): Map<string, Uint8Array> => {
    const found = stores.get(ws);
    if (found) return found;
    const made = new Map<string, Uint8Array>();
    stores.set(ws, made);
    return made;
  };
  return {
    put: async (ws, body) => {
      const hash = sha256Hex(body);
      const key = `${ws}/${hash}`;
      bucket(ws).set(key, body.slice());
      return { key, hash };
    },
    get: async (ws, key) => {
      const body = stores.get(ws)?.get(key);
      return body === undefined ? fail('NOT_FOUND', `no file ${key}`) : ok(body.slice());
    },
    signedUrl: async (ws, key, ttlSeconds) => `https://files.fake/${ws}/${key}?ttl=${ttlSeconds}`,
    delete: async (ws, key) => {
      stores.get(ws)?.delete(key);
    },
    deleteAll: async (ws) => {
      const count = stores.get(ws)?.size ?? 0;
      stores.delete(ws);
      return { deleted: count };
    },
  };
};

export const fileStoreSuite: PortSuite<FileStore> = async (make) => {
  const store = await make();
  const saved = await store.put(WS, new TextEncoder().encode('hello'));
  expectOk(await store.get(WS, saved.key), 'FileStore.get');
  expectErr(await store.get(WS_B, saved.key), 'NOT_FOUND', 'FileStore.get other workspace');
  const url = await store.signedUrl(WS, saved.key, 60);
  if (url.length === 0) throw new Error('FileStore.signedUrl must return a url');
  await store.delete(WS, saved.key);
  expectErr(await store.get(WS, saved.key), 'NOT_FOUND', 'FileStore.get deleted');
  const again = await store.put(WS, new TextEncoder().encode('again'));
  await store.put(WS_B, new TextEncoder().encode('other'));
  const removed = await store.deleteAll(WS);
  if (removed.deleted < 1) throw new Error('FileStore.deleteAll must report deleted rows');
  expectErr(await store.get(WS, again.key), 'NOT_FOUND', 'FileStore.deleteAll removes');
};

export const fakeAudit = (): Audit => {
  let seq = 0;
  return {
    append: async () => {
      seq += 1;
      return seq;
    },
  };
};

export const auditSuite: PortSuite<Audit> = async (make) => {
  const audit = await make();
  const one = await audit.append({ by: { type: 'person', id: 'user-1' }, action: 'suite.one' });
  const two = await audit.append({ by: { type: 'person', id: 'user-1' }, action: 'suite.two' });
  if (!(two > one)) throw new Error('Audit.append must give rising numbers');
};

type IndexedItem = Parameters<SearchIndex['put']>[0];

const searchable = (item: IndexedItem): string => `${item.title} ${item.text ?? ''} ${item.line ?? ''}`.toLowerCase();

const matchesWords = (item: IndexedItem, words: string): boolean =>
  words
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => searchable(item).includes(word));

export const fakeSearchIndex = (): SearchIndex => {
  const items = new Map<string, IndexedItem>();
  return {
    put: async (item) => {
      items.set(`${item.workspaceId}\0${item.ref}`, item);
    },
    remove: async (ws, ref) => {
      items.delete(`${ws}\0${ref}`);
    },
    find: async (who, words, page) => {
      const found = [...items.values()]
        .filter((item) => item.workspaceId === who.workspaceId && matchesWords(item, words))
        .slice(0, page.limit)
        .map((item) => ({
          ref: item.ref,
          title: item.title,
          type: item.type,
          ...(item.text === undefined ? {} : { snippet: item.text }),
        }));
      return { rows: found };
    },
  };
};

export const searchIndexSuite: PortSuite<SearchIndex> = async (make) => {
  const search = await make();
  const ref = 'item://docs/doc/search-suite' as Ref;
  await search.put({
    workspaceId: WS,
    ref,
    title: 'Glasshouse Venue Quote',
    text: 'Sunlight hall',
    blockId: 'docs',
    type: 'doc',
    updatedAt: 1,
    agentId: AGENT,
  });
  const seen = { workspaceId: WS, userId: USER, role: 'owner' as const };
  const found = await search.find(seen, 'Glasshouse', { limit: 10 });
  if (!found.rows.some((row) => row.ref === ref)) throw new Error('SearchIndex.find must find what was put');
  await search.remove(WS, ref);
  const after = await search.find(seen, 'Glasshouse', { limit: 10 });
  if (after.rows.some((row) => row.ref === ref)) throw new Error('SearchIndex.remove must remove');
};
