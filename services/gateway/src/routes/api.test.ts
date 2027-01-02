// The API on the fakes of packages/testkit, which refuse what the contracts refuse. Here stand the ways in that its packet's tests leave out.
import type { AgentId, Caller, Doors, UserId, WorkspaceId } from '@app/protocol';
import { fakeDoors, fakeIdSource } from '@app/testkit';
import { describe, expect, it } from 'vitest';
import type { KeptAnswer, KeptKeys } from '../middleware/once.ts';
import { type ApiNeeds, createApi } from './index.ts';

const WS = 'ws-fake' as WorkspaceId;
const AGENT = 'agent-fake' as AgentId;
const ORIGIN = 'https://app.example';
const IN = `/api/v1/workspaces/${WS}`;
const ON = `${IN}/agents/${AGENT}`;
const SECRET = 'plum harbour seventeen';
const me = (more: Partial<Caller> = {}): Caller => {
  const id = 'user-fake' as UserId;
  return {
    ...{ workspaceId: WS, by: { kind: 'person', id }, onBehalfOf: id, role: 'owner', via: 'web', traceId: 't-1' },
    ...more,
  };
};

const memoryKeys = (): KeptKeys => {
  const rows = new Map<string, { hash: string; done: Promise<KeptAnswer | null>; end(a: KeptAnswer | null): void }>();
  return {
    claim: async ({ key, requestHash }) => {
      const found = rows.get(key);
      if (found) return { kind: 'taken', requestHash: found.hash, answer: () => found.done };
      const { promise, resolve } = Promise.withResolvers<KeptAnswer | null>();
      rows.set(key, { hash: requestHash, done: promise, end: resolve });
      return { kind: 'mine' };
    },
    finish: async ({ key }, answer) => rows.get(key)?.end(answer),
    forget: async ({ key }) => {
      rows.get(key)?.end(null);
      rows.delete(key);
    },
  };
};

interface World {
  doors: Doors;
  needs: ApiNeeds;
  log: unknown[];
  ask(path: string, sent?: RequestInit & { headers?: Record<string, string> }): Promise<Response>;
  tell(path: string, body: unknown, key?: string): Promise<Response>;
}
const open = (caller: Caller = me()): World => {
  const doors = fakeDoors();
  const log: unknown[] = [];
  const needs: ApiNeeds = {
    ...{ access: doors.access, bus: doors.bus, actors: doors.actors, vault: doors.vault, redactor: doors.redactor },
    sessions: { caller: async () => ({ ok: true, value: caller }) },
    files: () => doors.files,
    keys: memoryKeys(),
    ownAgent: async () => ({ ok: true, value: AGENT }),
    signToken: async ({ actors }) => `signed for ${actors.join()}`,
    log: (line) => void log.push(line),
    clock: { now: () => 0 },
    ids: fakeIdSource(),
    origin: ORIGIN,
  };
  const api = createApi(needs);
  let keys = 0;
  const ask: World['ask'] = (path, sent) => api.fetch(new Request(`${ORIGIN}${path}`, sent));
  const tell: World['tell'] = (path, body, key = `key-${++keys}`) => {
    const headers = { 'content-type': 'application/json', 'idempotency-key': key };
    return ask(path, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
  };
  return { doors, needs, log, ask, tell };
};
const codeOf = async (answer: Response): Promise<unknown> =>
  ((await answer.json()) as { error?: { code?: string } }).error?.code;

describe('an API key', () => {
  const byKey = (): World => open(me({ via: 'api' }));
  it('runs a command', async () => {
    const answer = await byKey().tell(`${IN}/commands/tasks.list`, { input: { show: 'now' } });
    expect(answer.status).toBe(200);
  });
  it('gets no token for a socket, where it could say yes, and begins no sign-in', async () => {
    const api = byKey();
    for (const [path, body] of [
      [`${IN}/actor-token`, { actors: [] }],
      [`${IN}/connections/google/start`, {}],
      [`${ON}/approvals/approval-1/decide`, { decision: 'approve', argsHash: 'f' }],
    ] as const) {
      expect([path, (await api.tell(path, body)).status]).toEqual([path, 403]);
    }
  });
});

describe('a body', () => {
  it('that nobody could write down again is refused', async () => {
    const api = open();
    const deep = `${'['.repeat(500)}${']'.repeat(500)}`;
    for (const args of ['"\\ud800"', '1e999', deep, '{"\\udc00":1}']) {
      const answer = await api.tell(`${ON}/approvals/approval-1/revise`, `{"args":${args}}`);
      expect([args.slice(0, 20), answer.status]).toEqual([args.slice(0, 20), 400]);
    }
  });
  it('without a field that may hold anything is still not whole', async () => {
    const api = open();
    expect((await api.tell(`${ON}/approvals/approval-1/revise`, {})).status).toBe(400);
    expect((await api.tell(`${IN}/commands/tasks.list`, {})).status).toBe(400);
  });
  it('over 4 MB of JSON is too big, and one that is no JSON by its type is refused', async () => {
    const api = open();
    expect((await api.tell(`${ON}/turns`, { text: 'x'.repeat(4 * 1024 * 1024) })).status).toBe(413);
    const headers = { 'content-type': 'text/plain', 'idempotency-key': 'k' };
    const answer = await api.ask(`${ON}/turns`, { method: 'POST', headers, body: '{"text":"hi"}' });
    expect(answer.status).toBe(400);
  });
});

describe('a command', () => {
  it('with one key for everything is still counted for each thing it does', async () => {
    const api = open();
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) statuses.push((await api.tell(`${ON}/turns/turn-${i}/abort`, {}, 'one-key')).status);
    expect(statuses.at(-1)).toBe(429);
  });
  it('that is only for a helper is not for a person', async () => {
    const answer = await open().tell(`${IN}/commands/tools.invoke`, { input: { name: 'mail.send', args: {} } });
    expect([answer.status, await codeOf(answer)]).toEqual([403, 'NOT_ALLOWED']);
  });
});

describe('the log', () => {
  it('has no word of what a person wrote, also when a detail repeats it', async () => {
    const api = open();
    const text = `${SECRET}\n"quoted"`;
    Object.assign(api.needs.actors, {
      send: async () => ({ ok: false, error: { code: 'INTERNAL', detail: `no room for ${JSON.stringify({ text })}` } }),
    });
    await api.tell(`${ON}/turns`, { text });
    expect(JSON.stringify(api.log)).toContain('no room for');
    expect(JSON.stringify(api.log)).not.toMatch(/plum|seventeen|quoted/);
  });
  it('says where something broke, and not in its words', async () => {
    const api = open();
    const why = Object.assign(new Error(`bad ${SECRET}\n    at ${SECRET}`), { code: '23505', constraint: 'one_row' });
    Object.assign(api.needs.actors, {
      send: async () => {
        throw new Error('outer', { cause: why });
      },
    });
    await api.tell(`${ON}/turns`, { text: 'hi' });
    expect(api.log).toEqual([
      expect.objectContaining({
        ...{ code: 'INTERNAL', traceId: 't-1', places: expect.stringContaining('api.test.ts') },
        error: { name: 'Error', code: '23505', constraint: 'one_row' },
      }),
    ]);
    expect(JSON.stringify(api.log)).not.toMatch(/plum|outer/);
  });
});

describe('a file', () => {
  const upload = (api: World, name: string): Promise<Response> => {
    const headers = { 'content-type': 'text/plain', 'x-file-name': encodeURIComponent(name), 'idempotency-key': name };
    return api.ask(`${IN}/uploads`, { method: 'POST', headers: { ...headers, 'idempotency-key': 'k' }, body: 'hi' });
  };
  it.each(['../up.txt', 'a\\b.txt', '..', 'fdp\u202Etxt.exe', 'two\nlines.txt', 'x'.repeat(256)])(
    'is not called %j',
    async (name) => {
      expect((await upload(open(), name)).status).toBe(400);
    },
  );
  it('saved by 50 copies at the same moment is saved once, and all hear the same', async () => {
    const api = open();
    const part = { kind: 'doc', privacy: 'private_no_train' } as const;
    const first = await api.doors.files.save({ ...part, ref: null, body: Buffer.from('one') });
    if (!first.ok) throw new Error('the fake saved nothing');
    const path = `${ON}/artifacts/${first.value.ref.split('/').at(-1)}`;
    const headers = { 'if-match': `"${first.value.hash}"`, 'idempotency-key': 'k' };
    const save = () => api.ask(path, { method: 'PUT', headers, body: 'two' });
    const answers = await Promise.all(Array.from({ length: 50 }, save));
    const said = new Set(await Promise.all(answers.map(async (a) => `${a.status} ${await a.text()}`)));
    expect([...said]).toEqual([expect.stringMatching(/^200 .*"version":2/)]);
    expect(await (await api.ask(path)).text()).toBe('two');
  });
});

describe('signing in to another app', () => {
  it('begins once for two copies of a press, and the cookie is only for the line to us', async () => {
    const api = open();
    const begin = () => api.tell(`${IN}/connections/google/start`, {}, 'one-press');
    const [first, second] = [await begin(), await begin()];
    expect(await second.json()).toEqual(await first.json());
    expect(second.headers.get('set-cookie')).toBe(first.headers.get('set-cookie'));
    expect(first.headers.get('set-cookie')).toMatch(/^__Host-.*; Path=\/; .*HttpOnly; SameSite=Lax; Secure$/);
  });
  it('comes back to a page of ours with a code when nobody began it here', async () => {
    const answer = await open().ask('/oauth/google/return?state=made-up&code=c');
    expect([answer.status, answer.headers.get('location')]).toEqual([302, `${ORIGIN}/connections?error=EXPIRED`]);
  });
});
