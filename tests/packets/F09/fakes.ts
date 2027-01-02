// The world around the kit: the ports it needs, each small and each remembering what it was told.
import { createHash } from 'node:crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import {
  type Access,
  type Approval,
  type Audit,
  type Caller,
  type PolicyDecision,
  type PolicyInput,
  type Ref,
  RIGHTS,
  type WorkspaceId,
} from '../../../packages/protocol/src/index.ts';
import {
  fakeClock,
  fakeIdSource,
  fakeSearchIndex,
  fakeSharedStore,
  fakeWorkStore,
} from '../../../packages/testkit/src/index.ts';
import type { DoneRow, Surroundings, WorkspaceStore } from './built.ts';

/** Tuesday, January 5, 2027, 9:10 in Kolkata. */
export const NOW = Date.UTC(2027, 0, 5, 3, 40);
export const DAY = 86_400_000;
export const WS = 'ws-lantern' as WorkspaceId;
export const OTHER_WS = 'ws-other' as WorkspaceId;

type Agent = Extract<Caller['by'], { kind: 'agent' }>;
export const person = (o: Partial<Caller> = {}): Caller => ({
  workspaceId: WS,
  by: { kind: 'person', id: 'user-meera' as Caller['onBehalfOf'] },
  onBehalfOf: 'user-meera' as Caller['onBehalfOf'],
  role: 'owner',
  via: 'web',
  traceId: 'trace-1',
  ...o,
});
export const helper = (o: Partial<Caller> = {}): Caller =>
  person({
    by: {
      kind: 'agent',
      id: 'agent-meera' as Agent['id'],
      helperId: 'helper-ledger' as NonNullable<Agent['helperId']>,
    },
    via: 'turn',
    ...o,
  });

/** One of something for each workspace, made when it's first asked for. */
const perWorkspace = <T>(make: () => T): ((ws: WorkspaceId) => T) => {
  const all = new Map<WorkspaceId, T>();
  return (ws) => {
    const found = all.get(ws) ?? make();
    all.set(ws, found);
    return found;
  };
};

/** Reads RIGHTS as K21 does. What's in `hidden` isn't there for anyone, and who's in `refused` may do nothing. */
const makeAccess = (): Access & { hidden: Set<unknown>; refused: Set<string> } => {
  const hidden = new Set<unknown>();
  const refused = new Set<string>();
  return {
    hidden,
    refused,
    require: async (caller, right, on) => {
      if (on !== undefined && hidden.has(on)) return { ok: false, error: { code: 'NOT_FOUND', detail: 'hidden' } };
      const may = RIGHTS[right][caller.role] === 'yes' && !refused.has(caller.onBehalfOf);
      return may ? { ok: true, value: undefined } : { ok: false, error: { code: 'NOT_ALLOWED', detail: right } };
    },
    shut: async () => undefined,
  };
};

/** Asks about what leaves and lets the rest go, until a test says something else. */
const makeGate = () => {
  const gate = {
    asked: [] as PolicyInput[],
    says: (input: PolicyInput): PolicyDecision =>
      input.risk === 'consequential' ? { kind: 'ask', reason: 'It leaves', standingAllowed: false } : { kind: 'allow' },
    decide: async (input: PolicyInput) => {
      gate.asked.push(input);
      return gate.says(input);
    },
  };
  return gate;
};

const makeAudit = (): Audit & { lines: Parameters<Audit['append']>[0][] } => {
  const lines: Parameters<Audit['append']>[0][] = [];
  return { lines, append: async (line) => lines.push(line) };
};

/** A table whose rows are copied going in and coming out, as a database does. */
const makeTable = <T>(keyOf: (row: T) => string) => {
  const rows = perWorkspace(() => new Map<string, T>());
  return {
    rows: (ws: WorkspaceId): T[] => [...rows(ws).values()],
    get: async (ws: WorkspaceId, key: string) => structuredClone(rows(ws).get(key)),
    put: async (ws: WorkspaceId, row: T) => void rows(ws).set(keyOf(row), structuredClone(row)),
  };
};

const makeFiles = () => {
  const files = perWorkspace(() => new Map<Ref, { body: Uint8Array; version: number }>());
  const hashOf = (body: Uint8Array) => createHash('sha256').update(body).digest('hex');
  const of = (ws: WorkspaceId): Surroundings['files'] => ({
    read: async (ref) => {
      const found = files(ws).get(ref);
      if (!found) return { ok: false, error: { code: 'NOT_FOUND', detail: ref } };
      return { ok: true, value: { body: found.body, hash: hashOf(found.body) } };
    },
    save: async (given, body) => {
      const ref: Ref = given ?? `item://docs/doc/doc-${files(ws).size + 1}`;
      const version = (files(ws).get(ref)?.version ?? 0) + 1;
      files(ws).set(ref, { body, version });
      return { ok: true, value: { ref, hash: hashOf(body), version } };
    },
  });
  const store: WorkspaceStore = {
    all: async (ws) => [...files(ws)].map(([ref, { body }]) => ({ ref, body: new TextDecoder().decode(body) })),
    deleteAll: async (ws) => {
      const deleted = files(ws).size;
      files(ws).clear();
      return { deleted };
    },
  };
  return { of, store };
};

/** One real SQLite for each workspace, with the one table that the sample of records uses. */
const makeBases = () => {
  const bases = perWorkspace(() => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE customers (id TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL)');
    return db;
  });
  const of = (ws: WorkspaceId): ReturnType<Surroundings['base']> => ({
    read: async (sql, args = []) => ({
      ok: true,
      value: bases(ws)
        .prepare(sql)
        .all(...(args as SQLInputValue[])),
    }),
    write: async (sql, args = []) => {
      bases(ws)
        .prepare(sql)
        .run(...(args as SQLInputValue[]));
      return { ok: true, value: undefined };
    },
  });
  const store: WorkspaceStore = {
    all: async (ws) =>
      bases(ws)
        .prepare('SELECT * FROM customers ORDER BY id')
        .all()
        .map((row) => ({ ref: `item://records/customer/${row.id}`, body: { ...row } })),
    deleteAll: async (ws) => ({ deleted: Number(bases(ws).prepare('DELETE FROM customers').run().changes) }),
  };
  return { of, store };
};

const makePlatform = () => {
  const work = perWorkspace(fakeWorkStore);
  const store: WorkspaceStore = {
    all: async (ws) =>
      (await work(ws).tasks.list()).rows.map((body) => ({ ref: `item://tasks/task/${body.id}`, body })),
    deleteAll: async (ws) => {
      const { rows } = await work(ws).tasks.list();
      for (const row of rows) await work(ws).tasks.remove(row.id);
      return { deleted: rows.length };
    },
  };
  return { of: work, store };
};

/** Everything that outlives the program. Opened twice, it's the same workspace after a restart. */
export const makeLand = () => {
  const off = new Set<string>();
  const files = makeFiles();
  const bases = makeBases();
  const platform = makePlatform();
  const shared = perWorkspace(fakeSharedStore);
  return {
    access: makeAccess(),
    gate: makeGate(),
    audit: makeAudit(),
    clock: fakeClock(NOW),
    ids: fakeIdSource(),
    approvals: makeTable<Approval>((card) => card.id),
    done: makeTable<DoneRow>((row) => row.key),
    search: fakeSearchIndex(),
    stores: { files: files.store, base: bases.store, platform: platform.store },
    /** Mail that left. Nobody can take it back. */
    outbox: [] as string[],
    turnOff: (ws: WorkspaceId, block: string) => void off.add(`${ws} ${block}`),
    turnOn: (ws: WorkspaceId, block: string) => void off.delete(`${ws} ${block}`),
    isOn: async (ws: WorkspaceId, block: string) => !off.has(`${ws} ${block}`),
    asking: async (caller: Caller) => ({
      personsWords: caller.via === 'turn' ? 'Ask Kiran about Friday' : '',
      taint: 'private_no_train' as const,
      knownAddresses: [],
      ...(caller.via === 'turn' ? { turnId: 'turn-7' as NonNullable<Approval['turnId']> } : {}),
    }),
    surroundings: async ({ workspaceId: ws }: Caller): Promise<Surroundings> => ({
      actorKey: ['agent', ws, 'agent-meera' as Agent['id']],
      files: files.of(ws),
      base: () => bases.of(ws),
      work: platform.of(ws),
      shared: shared(ws),
      doors: {} as Surroundings['doors'],
      callPlugin: async () => ({ ok: false, error: { code: 'NOT_FOUND', detail: 'no plugin here' } }),
      emit: async () => undefined,
      link: async () => undefined,
    }),
  };
};
export type Land = ReturnType<typeof makeLand>;
/** What every store holds of one workspace, to compare before and after. */
export const holds = async ({ stores }: Land, ws: WorkspaceId) =>
  structuredClone({
    files: await stores.files.all(ws),
    base: await stores.base.all(ws),
    platform: await stores.platform.all(ws),
  });
