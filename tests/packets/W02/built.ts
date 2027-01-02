// What W02 builds, as its tests call it. Where contracts/protocol/client.ts leaves a name open, it stands here.
//
// packages/client/index.ts, which runs in a browser, on the phone and in a plain program
//   createClient(needs: ClientNeeds): Promise<Result<OpenClient>>
//     Asks GET /api/v1/me, or takes what the device kept when there's no connection. Nobody signed in gives NOT_SIGNED_IN.
//     It opens the workspace that was open last, otherwise the first one of `me`.
//   ClientProvider({ client, children }), and the four hooks of client.ts: useRead, useCommand, useWire, useConnection
//     The same React parts for the web and the phone: they import react, and neither react-dom nor react-native.
//   Everything from outside comes in through ClientNeeds. It uses no other clock, timer, network, storage or chance.
//
// packages/client/web/index.ts
//   browserNeeds({ address, open }): ClientNeeds      the real ones of a browser
//
// packages/client/phone/index.ts
//   phoneStore(database: PhoneDatabase): DeviceStore  over what expo-sqlite's openDatabaseAsync() gives. It makes its own tables
//
// What the two sides say to each other, where wire.ts and SPEC.md 5.2 leave it open:
// - POST /api/v1/workspaces/:ws/actor-token with { actors: ['agent/<ws>/<id>'] } gives { token, exp, actors }. An empty list asks for
//   the person's own agent, which `me` doesn't name: `actors` in the answer does. An actor's name is its key with / between the parts.
// - The socket is at /socket/<name of the actor>, and the token goes along in a subprotocol or in the address.
// - After hello the client sends `resume` on every line, the first one too. Events flow only after it. replay_done ends the replay.
//   After reload_needed the screen asks its reads again, once, and the flow goes on from the seq of that line's hello.
// - Every message with a key gets one command_answer with that key, also a turn and a yes. That's when "the actor has it".
// - A command that gives nothing is answered with output: null, or without `output`, which JSON makes of an undefined one. Both are done.
// - Commands go over the line, or by POST /api/v1/workspaces/:ws/commands/:id with the Idempotency-Key. Everything else with a key goes over the line.
// - After a break, what has no answer yet goes out again with its own key, and only after replay_done: a card may have changed meanwhile.
// - POST .../uploads takes the file itself as the body, with its type in Content-Type and its name in X-File-Name, as encodeURIComponent(name).
//   Every POST that isn't a read carries an Idempotency-Key, this one and .../speech and .../start too.
// - An error's body is { error: { code, ... } } on every route.
// - POST /api/auth/sign-out ends the session.
//
// What the spec is silent about, and these tests decide:
// - send() is fulfilled when the actor has answered. Was it refused, it's rejected with the error itself: { code, replacedBy?, ... }.
// - Without a line, a message (send_turn, steer) and a command with risk 'draft' or 'change' wait, in one row, in the order they were pressed.
//   They're kept on the device, so a closed tab loses none. What was pressed twice is two messages, also with the same words.
// - Without a line, a command with risk 'consequential' and a yes don't wait. They fail at once with
//   PROVIDER_DOWN, as the fake client of packages/testkit says it too, and nothing of them goes out later.
// - Keys and pointer moves for a computer (hand_input) are never kept, and never sent late.
// - A client whose session has ended elsewhere (401) also removes everything from the device, as after signOut().
// - RATE_LIMITED with `retryAt` isn't the end of a message. It goes again at that time, before the ones behind it.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  AppError,
  Client,
  Hooks,
  Me,
  Millis,
  Ref,
  Result,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';

/** One line to an actor, such as a WebSocket. */
export interface Line {
  send(text: string): void;
  close(): void;
}
export interface LineListener {
  opened(): void;
  heard(text: string): void;
  /** Also when it never opened. */
  closed(code: number): void;
}
export interface Asked {
  method: 'GET' | 'POST';
  /** From /api on. */
  path: string;
  headers?: Readonly<Record<string, string>>;
  /** Goes out as JSON, and a Blob as it is. */
  body?: unknown;
  /** How much of the body is out, from 0 to 1. */
  progress?(share: number): void;
}
export interface Answered {
  status: number;
  /** What the JSON said. */
  body: unknown;
}
/** What's kept on the device: texts under names. */
export interface DeviceStore {
  read(key: string): Promise<string | null>;
  /** All of them or none. null takes one away. */
  write(changes: Readonly<Record<string, string | null>>): Promise<void>;
  keys(): Promise<readonly string[]>;
  /** Leaves nothing, also not in the file below it. */
  clear(): Promise<void>;
}
export interface ClientNeeds {
  /** Rejects when there's no connection. Any status is an answer. */
  ask(asked: Asked): Promise<Answered>;
  /** `path` begins with /socket/. */
  connect(path: string, protocols: readonly string[], listener: LineListener): Line;
  store: DeviceStore;
  clock: { now(): Millis; after(ms: number, run: () => void): () => void };
  /** What the device itself says about its connection. It may say yes while nothing gets through. */
  network: { isOnline(): boolean; listen(changed: (isOnline: boolean) => void): () => void };
  newKey(): string;
  /** Goes to the page of a thing. */
  open(ref: Ref): void;
}
export interface OpenClient extends Client {
  connection(): { line: 'online' | 'offline' | 'behind'; me: Me; workspaceId: WorkspaceId };
  /** Done when the other workspace is open and nothing of the first is left. */
  switchTo(ws: WorkspaceId): Promise<void>;
  /** The tab or the app closes. What waits stays on the device. */
  close(): Promise<void>;
}
/** What send() is rejected with. */
export type Refused = Omit<AppError, 'detail'>;

/** The part of expo-sqlite's SQLiteDatabase that may be used. */
export interface PhoneDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: readonly (string | number | null)[]): Promise<{ changes: number }>;
  getFirstAsync<T>(source: string, params: readonly (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: readonly (string | number | null)[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type Door = Hooks & {
  createClient(needs: ClientNeeds): Promise<Result<OpenClient>>;
  ClientProvider: (props: { client: OpenClient; children?: unknown }) => unknown;
};
export type WebDoor = { browserNeeds(o: { address: string; open(ref: Ref): void }): ClientNeeds };
export type PhoneDoor = { phoneStore(database: PhoneDatabase): DeviceStore };

export const HERE = join(import.meta.dirname, '../../..');
export const PACKAGE = join(HERE, 'packages/client');
/** The path of a door, which has to be there. */
export const doorAt = (door: string): string => {
  const path = join(PACKAGE, door);
  if (!existsSync(path)) throw new Error(`not built: W02. There is no packages/client/${door}`);
  return path;
};
const opened = async <T>(door: string, names: (keyof T & string)[]): Promise<T> => {
  const found = (await import(/* @vite-ignore */ pathToFileURL(doorAt(door)).href)) as T;
  const missing = names.find((name) => typeof found[name] !== 'function');
  if (missing) throw new Error(`not built: W02. packages/client/${door} gives no ${missing}`);
  return found;
};
export const openDoor = (): Promise<Door> => opened<Door>('index.ts', ['createClient']);
export const openPhoneDoor = (): Promise<PhoneDoor> => opened<PhoneDoor>('phone/index.ts', ['phoneStore']);
