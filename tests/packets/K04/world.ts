// Everything behind the API, as fakes that a test can look into. A test opens its own, so nothing of one is left for the next.
import { createHash } from 'node:crypto';
import { onTestFinished } from 'vitest';
import type {
  ActorToken,
  AgentId,
  Artifact,
  Caller,
  ConnectionId,
  Doors,
  Ref,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';
import { FakeActors, type Happened } from './actors.ts';
import { type ApiNeeds, type KeptAnswer, type KeptKeys, type KeyRow, openApiDoor } from './built.ts';
import { type Answer, type Line, openLine, type Sent } from './http.ts';
import { accessOf, agentOf, asPerson, fail, LANTERN, type Name, NOW, ok, ownAgentOf, sessionsOf } from './people.ts';
import { type Entry, ONE_FOR_EACH } from './registry.ts';

export const ORIGIN = 'https://app.example';
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
const sha = (body: Uint8Array): string => createHash('sha256').update(body).digest('hex');

/** The table idempotency_keys. It only keeps rows: what they mean is the API's work. */
class FakeKeys implements KeptKeys {
  readonly rows = new Map<
    string,
    KeyRow & { done: Promise<KeptAnswer | null>; end(answer: KeptAnswer | null): void }
  >();
  private readonly at = (row: KeyRow): string => JSON.stringify([row.ws, row.user, row.key]);

  async claim(row: KeyRow): ReturnType<KeptKeys['claim']> {
    const found = this.rows.get(this.at(row));
    if (found) return { kind: 'taken', requestHash: found.requestHash, answer: () => found.done };
    const { promise, resolve } = Promise.withResolvers<KeptAnswer | null>();
    this.rows.set(this.at(row), { ...row, done: promise, end: resolve });
    return { kind: 'mine' };
  }
  async finish(row: KeyRow, answer: KeptAnswer): Promise<void> {
    this.rows.get(this.at(row))?.end(answer);
  }
  async forget(row: KeyRow): Promise<void> {
    this.rows.get(this.at(row))?.end(null);
    this.rows.delete(this.at(row));
  }
}

export interface KeptFile {
  ws: WorkspaceId;
  by: string;
  name: string;
  mime: string;
  hash: string;
  bytes: number;
}
type Doc = { ws: WorkspaceId; agent: AgentId | undefined; ref: Ref; body: Uint8Array; version: number };
/** The id of Meera's page in Lantern. */
export const PAGE = '01940000-0000-7000-8000-000000000077';

/** Keeps whatever it's given, as long as it came whole. So what the API lets through, shows. */
class FakeFiles {
  readonly kept: KeptFile[] = [];
  readonly docs: Doc[] = [
    {
      ws: LANTERN,
      agent: agentOf('meera'),
      ref: `item://docs/doc/${PAGE}`,
      body: Buffer.from('<h1>Plan</h1>'),
      version: 1,
    },
  ];

  of(caller: Caller, agent?: AgentId): ReturnType<ApiNeeds['files']> {
    const mine = (id: string): Doc | undefined =>
      this.docs.find((d) => d.ws === caller.workspaceId && d.agent === agent && d.ref.endsWith(`/${id}`));
    const look = (doc: Doc): Artifact => ({
      ...{ id: PAGE as Artifact['id'], kind: 'doc', title: 'Plan', hash: sha(doc.body), version: doc.version },
      ...{ privacy: 'private_no_train', madeBy: 'Meera', pinned: false, updatedAt: NOW, mime: 'text/html' },
    });
    return {
      get: async (id) => {
        const doc = mine(id);
        return doc ? ok(look(doc)) : fail('NOT_FOUND');
      },
      read: async (ref) => {
        const doc = mine(ref.split('/').at(-1) ?? '');
        return doc ? ok({ body: doc.body, hash: sha(doc.body), artifact: look(doc) }) : fail('NOT_FOUND');
      },
      save: async (p) => {
        const doc = mine((p.ref ?? '').split('/').at(-1) ?? '');
        if (!doc) return fail('NOT_FOUND');
        const hash = sha(doc.body);
        if (p.baseHash !== hash) {
          return { ok: false, error: { code: 'CONFLICT', detail: 'someone saved in between', current: { hash } } };
        }
        Object.assign(doc, { body: p.body, version: doc.version + 1 });
        return ok({ ref: doc.ref, hash: sha(p.body), version: doc.version });
      },
      upload: (p) => this.upload(caller, p),
    };
  }

  private async upload(
    caller: Caller,
    p: Parameters<Doors['files']['upload']>[0],
  ): ReturnType<Doors['files']['upload']> {
    const hash = createHash('sha256');
    let bytes = 0;
    for await (const piece of p.body) {
      hash.update(piece);
      bytes += piece.length;
    }
    this.kept.push({ ws: caller.workspaceId, by: p.by, name: p.name, mime: p.mime, hash: hash.digest('hex'), bytes });
    return ok({ ref: `item://library/file/file-${this.kept.length}`, name: p.name, type: p.mime, bytes });
  }
}

/** Keeps its promise: a state is good once, for 10 minutes. But `finish` isn't told who came back, so it can't know that. */
class FakeVault implements Pick<Doors['vault'], 'begin' | 'finish'> {
  readonly begun: Parameters<Doors['vault']['begin']>[0][] = [];
  /** The connections that were made, by who started them. */
  readonly made: { provider: string; for: string }[] = [];
  /** Where the vault says that the person goes back to. */
  back = '/settings/connections';
  private readonly now: () => number;
  private readonly states = new Map<string, { provider: string; userId: string; until: number }>();

  constructor(now: () => number) {
    this.now = now;
  }
  async begin(p: Parameters<Doors['vault']['begin']>[0]): ReturnType<Doors['vault']['begin']> {
    if (p.provider !== 'google' && p.provider !== 'slack') return fail('NOT_FOUND');
    this.begun.push(p);
    const state = `state-${this.begun.length}-of-${p.userId}`;
    this.states.set(state, { provider: p.provider, userId: p.userId, until: this.now() + 10 * MINUTE });
    return ok({ url: `https://accounts.example/${p.provider}?state=${state}`, state });
  }
  async finish(p: Parameters<Doors['vault']['finish']>[0]): ReturnType<Doors['vault']['finish']> {
    const found = this.states.get(p.state);
    if (found?.provider !== p.provider || found.until <= this.now()) return fail('EXPIRED');
    this.states.delete(p.state);
    this.made.push({ provider: p.provider, for: found.userId });
    return ok({
      id: `connection-${this.made.length}` as ConnectionId,
      accountLabel: 'x@lantern.example',
      back: this.back,
    });
  }
}

/** Finds keys that look like one, as K10 will. */
export const PLANTED_KEY = 'sk-or-v1-0000planted0000planted0000';
const clean = (text: string) => ({ text: text.replaceAll(/sk-or-v1-\w+/g, '[key]'), found: [] });

export interface World extends Happened {
  needs: ApiNeeds;
  clock: { now(): number; advance(ms: number): void };
  files: FakeFiles;
  vault: FakeVault;
  keys: FakeKeys;
  signed: ActorToken[];
  log: unknown[];
}
export const makeWorld = (commands: readonly Entry[] = ONE_FOR_EACH): World => {
  let now = NOW;
  let ids = 0;
  const clock = {
    now: () => now,
    advance: (ms: number) => {
      now += ms;
    },
  };
  const actors = new FakeActors(commands, clock.now);
  const [files, vault, keys] = [new FakeFiles(), new FakeVault(clock.now), new FakeKeys()];
  const signed: ActorToken[] = [];
  const log: unknown[] = [];
  const needs: ApiNeeds = {
    sessions: sessionsOf(),
    access: accessOf(),
    bus: { list: () => commands },
    actors,
    files: (caller, agent) => files.of(caller, agent),
    vault,
    redactor: { clean },
    keys,
    ownAgent: ownAgentOf,
    signToken: async (claims) => `signed-${signed.push(claims)}`,
    log: (line) => void log.push(line),
    clock: { now: clock.now },
    ids: { next: () => `01KX0000000000000000000000${++ids}` },
    origin: ORIGIN,
  };
  return { ...actors.happened, needs, clock, files, vault, keys, signed, log };
};

export interface Api extends World {
  line: Line;
  /** One request of a signed-in person, Meera when nobody is named. Each has a key of its own, unless it brings one. */
  ask(method: string, path: string, sent?: Sent & { as?: Name }): Promise<Answer>;
  /** POST a command in Lantern. */
  press(command: string, input: unknown, sent?: { as?: Name; headers?: Record<string, string> }): Promise<Answer>;
}
/** The API in this world, behind a real address on this machine. */
export const openApi = async (world: World = makeWorld()): Promise<Api> => {
  const createApi = await openApiDoor();
  const line = await openLine(createApi(world.needs));
  onTestFinished(() => line.close());
  let keys = 0;
  const ask: Api['ask'] = (method, path, sent = {}) => {
    const key = method === 'GET' ? {} : { 'idempotency-key': `key-${++keys}` };
    const type = sent.body === undefined ? {} : { 'content-type': 'application/json' };
    const headers = { ...asPerson(sent.as ?? 'meera'), ...key, ...type, ...sent.headers };
    return line.ask(method, path, { headers, body: sent.body });
  };
  const press: Api['press'] = (command, input, sent = {}) =>
    ask('POST', `/api/v1/workspaces/${LANTERN}/commands/${command}`, { ...sent, body: { input } });
  return { ...world, line, ask, press };
};
