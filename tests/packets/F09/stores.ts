// Fakes for the four store kinds a manifest can name: files, base, platform and search.
// Each keeps data per workspace, exports its rows and deletes the whole workspace.
import { createHash } from 'node:crypto';
import type {
  BaseId,
  BlockContext,
  FileStore,
  Helper,
  HelperId,
  Kept,
  Ref,
  SearchIndex,
  SharedStore,
  Task,
  TaskId,
  WorkStore,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';
import type { BaseWorkspaceStore, PlatformWorkspaceStore } from './built.ts';
import { refOf } from './primitives.ts';

const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

const makeKept = <T extends { id: K }, K extends string>(map: Map<K, T>): Kept<T, K> => ({
  list: async () => ({ rows: [...map.values()] }),
  get: async (id) => {
    const row = map.get(id);
    return row ? { ok: true, value: row } : { ok: false, error: { code: 'NOT_FOUND', detail: String(id) } };
  },
  put: async (row) => {
    map.set(row.id, row);
    return { ok: true, value: row };
  },
  remove: async (id) => {
    map.delete(id);
    return { ok: true, value: undefined };
  },
});

const emptyKept = <T, K>(): Kept<T, K> => ({
  list: async () => ({ rows: [] }),
  get: async () => ({ ok: false, error: { code: 'NOT_FOUND', detail: 'empty' } }),
  put: async (row) => ({ ok: true, value: row }),
  remove: async () => ({ ok: true, value: undefined }),
});

export type FakeFileStore = FileStore & {
  listWorkspace(ws: WorkspaceId): Promise<readonly { key: string; bytes: Uint8Array }[]>;
  contextFor(ws: WorkspaceId): BlockContext['files'];
  countFor(ws: WorkspaceId): number;
};

export const makeFileStore = (): FakeFileStore => {
  const buckets = new Map<WorkspaceId, Map<string, { ref: Ref; bytes: Uint8Array; hash: string; version: number }>>();
  const bucket = (ws: WorkspaceId) => {
    const found = buckets.get(ws);
    if (found) return found;
    const created = new Map<string, { ref: Ref; bytes: Uint8Array; hash: string; version: number }>();
    buckets.set(ws, created);
    return created;
  };
  let seq = 0;

  return {
    put: async (ws, body) => {
      const hash = sha256(body);
      const key = `${ws}/${hash}`;
      bucket(ws).set(key, { ref: refOf('docs', 'doc', hash.slice(0, 8)), bytes: body, hash, version: 1 });
      return { key, hash };
    },
    get: async (ws, key) => {
      const found = bucket(ws).get(key);
      return found ? { ok: true, value: found.bytes } : { ok: false, error: { code: 'NOT_FOUND', detail: key } };
    },
    signedUrl: async (_ws, key) => `https://files.local/${key}`,
    delete: async (ws, key) => {
      bucket(ws).delete(key);
    },
    deleteAll: async (ws) => {
      const items = bucket(ws);
      const deleted = items.size;
      items.clear();
      return { deleted };
    },
    listWorkspace: async (ws) => [...bucket(ws).entries()].map(([key, item]) => ({ key, bytes: item.bytes })),
    countFor: (ws) => bucket(ws).size,
    contextFor: (ws) => ({
      read: async (ref) => {
        const found = [...bucket(ws).values()].find((item) => item.ref === ref);
        return found
          ? { ok: true, value: { body: found.bytes, hash: found.hash } }
          : { ok: false, error: { code: 'NOT_FOUND', detail: ref } };
      },
      save: async (ref, body) => {
        seq += 1;
        const hash = sha256(body);
        const finalRef = ref ?? refOf('docs', 'doc', `doc-${seq}`);
        const prev = [...bucket(ws).values()].find((item) => item.ref === finalRef);
        const version = (prev?.version ?? 0) + 1;
        bucket(ws).set(`${ws}/${finalRef}`, { ref: finalRef, bytes: body, hash, version });
        return { ok: true, value: { ref: finalRef, hash, version } };
      },
    }),
  };
};

export type FakeBaseStore = BaseWorkspaceStore & {
  countFor(ws: WorkspaceId): number;
  rowsFor(ws: WorkspaceId, id: BaseId): unknown[];
};

export const makeBaseStore = (): FakeBaseStore => {
  const byWs = new Map<WorkspaceId, Map<BaseId, unknown[]>>();
  const wsBases = (ws: WorkspaceId) => {
    const found = byWs.get(ws);
    if (found) return found;
    const created = new Map<BaseId, unknown[]>();
    byWs.set(ws, created);
    return created;
  };
  const rowsOf = (ws: WorkspaceId, id: BaseId): unknown[] => {
    const bases = wsBases(ws);
    const found = bases.get(id);
    if (found) return found;
    const created: unknown[] = [];
    bases.set(id, created);
    return created;
  };
  return {
    rowsFor: rowsOf,
    countFor: (ws) => [...wsBases(ws).values()].reduce((sum, rows) => sum + rows.length, 0),
    forWorkspace: (ws) => (id) => ({
      read: async () => ({ ok: true, value: [...rowsOf(ws, id)] }),
      write: async (sql, args = []) => {
        const rows = rowsOf(ws, id);
        if (sql.startsWith('DELETE')) {
          const target = args[0];
          const kept = rows.filter((row) => (row as { id?: unknown }).id !== target);
          rows.splice(0, rows.length, ...kept);
        } else {
          rows.push(args[0]);
        }
        return { ok: true, value: undefined };
      },
    }),
    exportWorkspace: async (ws) => [...wsBases(ws).entries()].map(([id, rows]) => ({ baseId: id, rows: [...rows] })),
    deleteWorkspace: async (ws) => {
      const removed = [...wsBases(ws).values()].reduce((sum, rows) => sum + rows.length, 0);
      wsBases(ws).clear();
      return { removed };
    },
  };
};

export type FakePlatformStore = PlatformWorkspaceStore & {
  tasksFor(ws: WorkspaceId): Map<TaskId, Task>;
  countFor(ws: WorkspaceId): number;
};

export const makePlatformStore = (): FakePlatformStore => {
  const tasksByWs = new Map<WorkspaceId, Map<TaskId, Task>>();
  const helpersByWs = new Map<WorkspaceId, Map<HelperId, Helper>>();
  const tasksOf = (ws: WorkspaceId) => {
    const found = tasksByWs.get(ws);
    if (found) return found;
    const created = new Map<TaskId, Task>();
    tasksByWs.set(ws, created);
    return created;
  };
  const helpersOf = (ws: WorkspaceId) => {
    const found = helpersByWs.get(ws);
    if (found) return found;
    const created = new Map<HelperId, Helper>();
    helpersByWs.set(ws, created);
    return created;
  };

  return {
    tasksFor: tasksOf,
    countFor: (ws) => tasksOf(ws).size + helpersOf(ws).size,
    workFor: (ws): WorkStore => ({
      chats: emptyKept(),
      messages: emptyKept(),
      tasks: makeKept(tasksOf(ws)),
      approvals: emptyKept(),
      standingRules: emptyKept(),
      runs: emptyKept(),
      schedules: emptyKept(),
      screens: emptyKept(),
      habits: emptyKept(),
      comments: emptyKept(),
      workflows: emptyKept(),
      workflowRuns: emptyKept(),
      send: async (): Promise<{ ok: true; value: undefined }> => ({ ok: true, value: undefined }),
    }),
    sharedFor: (ws): SharedStore => ({
      helpers: makeKept(helpersOf(ws)),
      query: async () => [],
    }),
    exportWorkspace: async (ws) => [
      { table: 'tasks', rows: [...tasksOf(ws).values()] },
      { table: 'helpers', rows: [...helpersOf(ws).values()] },
    ],
    deleteWorkspace: async (ws) => {
      const removed = tasksOf(ws).size + helpersOf(ws).size;
      tasksOf(ws).clear();
      helpersOf(ws).clear();
      return { removed };
    },
  };
};

type SearchRow = Parameters<SearchIndex['put']>[0];
export type FakeSearchIndex = SearchIndex & {
  countFor(ws: WorkspaceId): number;
  deleteWorkspace(ws: WorkspaceId): Promise<number>;
};

export const makeSearchIndex = (): FakeSearchIndex => {
  const rows = new Map<string, SearchRow>();
  const keyOf = (ws: WorkspaceId, ref: Ref) => `${ws}::${ref}`;
  return {
    put: async (item) => {
      rows.set(keyOf(item.workspaceId, item.ref), item);
    },
    remove: async (ws, ref) => {
      rows.delete(keyOf(ws, ref));
    },
    find: async (who, words, page) => {
      const needle = words.toLowerCase();
      const matched = [...rows.values()]
        .filter((row) => row.workspaceId === who.workspaceId)
        .filter((row) => `${row.title} ${row.text ?? ''} ${row.line ?? ''}`.toLowerCase().includes(needle))
        .slice(0, page.limit)
        .map((row) => ({ ref: row.ref, title: row.title, type: row.type }));
      return { rows: matched };
    },
    countFor: (ws) => [...rows.values()].filter((row) => row.workspaceId === ws).length,
    deleteWorkspace: async (ws) => {
      let removed = 0;
      for (const [key, row] of [...rows.entries()]) {
        if (row.workspaceId === ws) {
          rows.delete(key);
          removed += 1;
        }
      }
      return removed;
    },
  };
};
