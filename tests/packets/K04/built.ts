// What K04 builds, as its tests call it. This file is the one place that says so. What it doesn't name is the builder's own.
//
// services/gateway/src/routes/index.ts
//   createApi(needs: ApiNeeds): { fetch(request: Request): Response | Promise<Response> }
//     The routes of SPEC.md 5.2 that are K04's: see routeCases() in routes.ts. A Hono app is such an object. Each call makes a fresh one.
// services/gateway/src/routes/openapi.json
//   The OpenAPI file, committed. GET /api/v1/openapi.json gives the same. API-2 compares it with the contracts and with the table of 5.2.
// services/gateway/src/middleware/index.ts
//   createLimits({ clock }): Limits
//     The one counter behind limits.json, also for those who have no route here: speech (C08), sockets (K02), chat apps (K27), API keys (E05).
//
// Where the spec leaves the words on the line open, these tests decide:
// - `...` in the table stands for /workspaces/:ws/agents/:a, the last whole address before it. Cards, turns and files lie in an agent.
// - A refused answer is { error: AppError without `detail` }, with its status in ERROR_STATUS. CommandAnswer says the same without its `kind`.
//   413 and 415 have no code of their own in errors.ts, so any code of errors.ts may stand there.
// - Every POST and PUT that isn't a read takes `Idempotency-Key`. Without one it's 400, and nothing happens.
//   Reads need none, and neither does actor-token, which changes nothing.
//   A copy counts once toward the limits, and a request that was refused for its limit isn't kept: the same key works later.
// - The body of a turn, a yes, an edit and a reconcile is its ClientCommand of wire.ts without `type`, the key and what the address says.
//   So a yes is { decision, argsHash, dontAskAgain? }. What the actor gives back is the answer. GET .../approvals/:id gives
//   the card itself, which the command 'approvals.get' reads in the actor.
// - An upload is the file itself as the body, its type in Content-Type and its name in `X-File-Name`, as encodeURIComponent(name).
//   MB can be read in two ways: 30,000,000 bytes must go in, and one more than 30 * 1024 * 1024 must not.
// - `If-Match` carries the file's hash between quotes.
// - actor-token takes { actors: string[] }, each an ActorKey joined with '/'. An empty list asks for the person's own agent.
//   It gives { token, exp, actors }, with exp in milliseconds. In the token itself, iat and exp are seconds, as in every JWT.
// - connections/:provider/start takes { again? }, the connection to sign in to once more.
// - In the OpenAPI file (3.1), each command has an address of its own: /workspaces/{ws}/commands/tasks.list. The rest stand as in the table.
//   It lists the whole table, also what K03 and C08 answer. Only the row "From G5" may be missing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  ActorToken,
  AgentId,
  Caller,
  Clock,
  Doors,
  IdSource,
  Result,
  Sha256,
  UserId,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';

/** One row of `idempotency_keys` in contracts/postgres. */
export interface KeyRow {
  ws: WorkspaceId;
  user: UserId;
  key: string;
  requestHash: Sha256;
}
export interface KeptAnswer {
  status: number;
  body: unknown;
}
/** What's kept under a key, for what no actor remembers by itself, such as an upload. */
export interface KeptKeys {
  /** INSERT ... ON CONFLICT DO NOTHING. 'mine': this request came first, and ends with finish() or forget().
   *  'taken': someone was first, with this hash. `answer()` waits until they're done, and gives null when they forgot it. */
  claim(
    row: KeyRow,
  ): Promise<{ kind: 'mine' } | { kind: 'taken'; requestHash: Sha256; answer(): Promise<KeptAnswer | null> }>;
  finish(row: KeyRow, answer: KeptAnswer): Promise<void>;
  forget(row: KeyRow): Promise<void>;
}

export interface ApiNeeds {
  sessions: Pick<Doors['sessions'], 'caller'>;
  access: Pick<Doors['access'], 'require'>;
  /** Only to know what there is, and its risk. Commands run through `actors.run`, in the actor. */
  bus: Pick<Doors['bus'], 'list'>;
  actors: Pick<Doors['actors'], 'run' | 'send'>;
  /** The files of this caller's workspace, and with an agent the ones of that agent. */
  files(caller: Caller, agent?: AgentId): Pick<Doors['files'], 'get' | 'read' | 'save' | 'upload'>;
  vault: Pick<Doors['vault'], 'begin' | 'finish'>;
  redactor: Pick<Doors['redactor'], 'clean'>;
  keys: KeptKeys;
  /** The person's own agent in this workspace. A guest has none: NOT_FOUND. */
  ownAgent(caller: Caller): Promise<Result<AgentId>>;
  /** Signs with ACTOR_TOKEN_PRIVATE_KEY. */
  signToken(claims: ActorToken): Promise<string>;
  /** Where `detail` goes, cleaned. Never what a person sent in. */
  log(line: Readonly<Record<string, unknown>>): void;
  clock: Clock;
  ids: IdSource;
  /** Our own address, such as https://app.example. A person is never sent anywhere else. */
  origin: string;
}
export interface Api {
  fetch(request: Request): Response | Promise<Response>;
}

/** What can be counted over a time. The names of these tests, one for each row of the table in 5.2. */
export type Counted =
  'messages' | 'reads' | 'changes' | 'uploads' | 'speech' | 'api_key_calls' | 'chat_app_messages' | 'free_workspaces';
/** What may be there at the same time. */
export type AtOnce = 'tasks_on_free' | 'tasks_on_paid' | 'sockets';
export interface Limits {
  /** Counts one for `who`: a person, a key, a linked chat or a network. Over the number: RATE_LIMITED with retryAt, and it isn't counted. */
  take(limit: Counted, who: string): Result<void> | Promise<Result<void>>;
  /** May there be one more, when `already` are there? No: RATE_LIMITED. Nobody knows when one ends, so there's no retryAt. */
  fits(limit: AtOnce, already: number): Result<void> | Promise<Result<void>>;
}

export const HERE = join(import.meta.dirname, '../../..');
export const ROUTES = 'services/gateway/src/routes';
export const MIDDLEWARE = 'services/gateway/src/middleware';
export const notBuilt = (what: string): Error => new Error(`not built: K04. ${what}`);

const opened = async <T>(path: string, name: string): Promise<T> => {
  const whole = join(HERE, path);
  if (!existsSync(whole)) throw notBuilt(`There is no ${path}`);
  const found = (await import(/* @vite-ignore */ pathToFileURL(whole).href)) as Record<string, unknown>;
  if (typeof found[name] !== 'function') throw notBuilt(`${path} gives no ${name}`);
  return found[name] as T;
};
export const openApiDoor = (): Promise<(needs: ApiNeeds) => Api> => opened(`${ROUTES}/index.ts`, 'createApi');
export const openLimits = (): Promise<(needs: { clock: Clock }) => Limits> =>
  opened(`${MIDDLEWARE}/index.ts`, 'createLimits');
