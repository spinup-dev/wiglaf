// KIT-2: the suite is the one that the real thing runs too, so it lets a right one through and stops a broken one.
// The suites for computers, browsers, connectors and chat apps are F17's (contracts/suites.md), and are left out here.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Budget, FileStore, SearchIndex, Vault } from '../../../../contracts/protocol/ports.ts';
import type {
  Access,
  CommandBus,
  Control,
  Files,
  Hands,
  NetGuard,
  Redactor,
  WorkflowEngine,
  WorkStore,
} from '../../../../contracts/protocol/services.ts';
import { fake, suiteOf, withChange } from './kit.ts';

const okNothing = { ok: true, value: undefined } as const;

describe('a right one passes', () => {
  // Ids in Postgres are UUIDv7 (ids.ts). The suite wants two sources to give the same id, which no real source may do.
  it('an id source whose ids never repeat', async () => {
    await expect(suiteOf('IdSource')(() => ({ next: () => randomUUID() }))).resolves.toBeUndefined();
  });

  // Clock is `now(): Millis`. A real one goes on between two looks. Only the fake stands still.
  it('a clock that goes on', async () => {
    let at = 0;
    const going = {
      now: () => {
        at += 1;
        return at;
      },
    };
    await expect(suiteOf('Clock')(() => going)).resolves.toBeUndefined();
  });
});

const fileStore = (): FileStore => fake<FileStore>('FileStore');
const emptyStore = (): FileStore => {
  const real = fileStore();
  return withChange(real, {
    get: async (ws, key) => {
      const got = await real.get(ws, key);
      return got.ok ? { ok: true, value: new Uint8Array() } : got;
    },
  });
};
const wipesEveryone = (): FileStore => {
  const real = fileStore();
  const seen = new Set<Parameters<FileStore['put']>[0]>();
  return withChange(real, {
    put: (ws, body) => {
      seen.add(ws);
      return real.put(ws, body);
    },
    deleteAll: async (ws) => {
      const own = await real.deleteAll(ws);
      for (const other of seen) await real.deleteAll(other);
      return own;
    },
  });
};
const findsEverywhere = (): SearchIndex => {
  const workspaces = new Set<Parameters<SearchIndex['remove']>[0]>();
  const real = fake<SearchIndex>('SearchIndex');
  return withChange(real, {
    put: (item) => {
      workspaces.add(item.workspaceId);
      return real.put(item);
    },
    find: async (who, words, page) => {
      const all = await Promise.all(
        [...workspaces].map((workspaceId) => real.find({ ...who, workspaceId }, words, page)),
      );
      return { rows: all.flatMap((found) => found.rows) };
    },
  });
};
const signsInTwice = (): Vault => {
  const real = fake<Vault>('Vault');
  const first = new Map<string, Awaited<ReturnType<Vault['finish']>>>();
  return withChange(real, {
    finish: async (p) => {
      const done = first.get(p.state) ?? (await real.finish(p));
      first.set(p.state, done);
      return done;
    },
  });
};
const settlesTwice = (): Budget => {
  const real = fake<Budget>('Budget');
  return withChange(real, {
    hold: async (what, usd) => {
      const held = await real.hold(what, usd);
      return held.ok ? { ok: true, value: withChange(held.value, { settle: async () => okNothing }) } : held;
    },
  });
};

const BROKEN: readonly (readonly [port: string, fault: string, make: () => unknown])[] = [
  ['FileStore', 'gives back empty bytes', emptyStore],
  ['FileStore', "deletes every customer's files at once (DAT-13)", wipesEveryone],
  ['SearchIndex', "finds another customer's things (INV-10)", findsEverywhere],
  ['Vault', 'takes one sign-in state twice (ACC-5, API-11)', signsInTwice],
  ['Budget', 'settles one hold twice (BUD-1)', settlesTwice],
  [
    'Access',
    'says yes to everything (ACC-2)',
    () => withChange(fake<Access>('Access'), { require: async () => okNothing }),
  ],
  [
    'Redactor',
    'removes nothing (POL-3)',
    () => withChange(fake<Redactor>('Redactor'), { clean: (text) => ({ text, found: [] }) }),
  ],
  [
    'NetGuard',
    'calls addresses inside our own network (NET-1)',
    () => withChange(fake<NetGuard>('NetGuard'), { fetch: async () => ({ ok: true, value: new Response('secret') }) }),
  ],
  [
    'CommandBus',
    'runs an act without a yes (API-7)',
    () => withChange(fake<CommandBus>('CommandBus'), { run: async () => ({ kind: 'done', output: null }) }),
  ],
  ['Hands', 'takes an old lease (RUN-5)', () => withChange(fake<Hands>('Hands'), { used: async () => okNothing })],
  [
    'Control',
    'takes keys from someone who has no control (section 8.1)',
    () => withChange(fake<Control>('Control'), { input: async () => okNothing }),
  ],
  ['Files', 'reads back empty bytes', emptyFiles],
  [
    'WorkflowEngine',
    'takes one yes twice (ENG-2)',
    () => withChange(fake<WorkflowEngine>('WorkflowEngine'), { resume: async () => okNothing }),
  ],
  [
    'WorkStore',
    'takes a yes for a card that is not there',
    () => withChange(fake<WorkStore>('WorkStore'), { send: async () => okNothing }),
  ],
];

function emptyFiles(): Files {
  const real = fake<Files>('Files');
  return withChange(real, {
    read: async (ref, version) => {
      const read = await real.read(ref, version);
      return read.ok ? { ok: true, value: { ...read.value, body: new Uint8Array() } } : read;
    },
  });
}

describe('a broken one is stopped', () => {
  it.each(BROKEN)('%s that %s', async (port, _, make) => {
    await expect(suiteOf(port)(make)).rejects.toThrow();
  });
});
