// What K01 builds, as its tests call it. This file is the one place that says so. What it doesn't name is the builder's own.
//
// services/actors/src/agent/index.ts exports createAgentEngine(needs: AgentNeeds): AgentEngine.
// One engine is one agent that is awake. To wake it again after a crash, a new one is made on the same `db`.
//
// 1. What lives on. `db` is the agent's own SQLite, with the tables of contracts/sqlite/agent.sql. Nothing else of the engine
//    outlives the process, so what Pi Durable must remember is in `db` too. Tables beside those of agent.sql are welcome.
// 2. Everything outside is a door in `needs`. A test "kills the process" at a chosen call of a door: that call never
//    happens, no call before or after it ever answers, and an open transaction is rolled back.
// 3. Time. The tests hold Date, setTimeout and setInterval still (vi.useFakeTimers) and `clock` reads the same time. So wait
//    with the global setTimeout. AbortSignal.timeout and node:timers run on real time, and no test waits for that.
// 4. In a turn, tools run through doors.tools: get(name, caller), then the tool's effect() and call(). When the gate asks, the engine
//    makes the card. A call may also answer NEEDS_YES with an approvalId: then somebody behind the tool made it.
//    The act of a yes runs as the top of tests/packets/F09/built.ts says: doors.bus.run(caller, card.tool, card.args, card.id).
//    The card's id is its key, and the bus looks at the card itself once more.
// 5. What the chat and the cards show is read from the tables, since contracts/sqlite says what stands where. Steps have the
//    six kinds named there, and a limit that ends a turn is an 'error' in `ui_events`, with its code and turnId.
// 6. One step is one call of a model or one call of a tool, or a model's call and its tools together. Both fit the tests.
//
// What the tests leave out must stay optional: which product it is, the person's language, and whatever else the builder adds.
// The live connection (tests/packets/K02/door.ts) reads `writing()` and is told by `tell`. Its run() is a send() of run_command.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  ActorKey,
  ANSWERED_BY,
  Caller,
  ClientCommand,
  Clock,
  Doors,
  IdSource,
  MessageId,
  MessagePart,
  Result,
  ServerEvent,
  UserId,
} from '../../../packages/protocol/src/index.ts';

export const HERE = join(import.meta.dirname, '../../..');
const ENTRY = 'services/actors/src/agent/index.ts';

/** As `c.db` of rivetkit/db. One connection, so BEGIN and COMMIT go through it too. Without args the text may hold several statements. */
export interface AgentDb {
  execute<Row = Record<string, unknown>>(sql: string, ...args: unknown[]): Promise<Row[]>;
}

/** Brings a file from version `to - 1` to version `to` (DAT-6). It knows nothing of `schema_version`: the engine keeps that row. */
export interface Change {
  to: number;
  run(db: AgentDb): Promise<void>;
}

/** What another packet answers, by ANSWERED_BY in wire.ts. The actor finds these in its compose/ folder and gives them to the engine, which
 *  sees to it that each key is done once (WIR-7). What an answerer writes through this `db` and its row in `done_commands` are saved
 *  together, or neither is. For run_command the value is the CommandAnswer. */
export type Answerer = (ask: { caller: Caller; command: ClientCommand; db: AgentDb }) => Promise<Result<unknown>>;
type Keyed = Extract<ClientCommand, { idempotencyKey: string }>['type'];
export type AnsweredElsewhere = { [T in Keyed]: (typeof ANSWERED_BY)[T] extends 'K01' ? never : T }[Keyed];

export interface AgentNeeds {
  key: Extract<ActorKey, readonly ['agent', ...unknown[]]>;
  /** A channel's agent has no connections, and its turns belong to whoever asked. */
  owner: { kind: 'person'; id: UserId } | { kind: 'channel' };
  db: AgentDb;
  clock: Clock;
  ids: IdSource;
  doors: Doors;
  answerers: Readonly<Record<AnsweredElsewhere, Answerer>>;
  /** Every event for the screens: a stored one after its row is in `ui_events`. It answers nothing and never waits. */
  tell(event: ServerEvent): void;
  /** In place of the engine's own list of changes. Left out everywhere but in DAT-6. */
  changes?: readonly Change[];
}

export interface AgentEngine {
  /** Makes the tables in an empty file, brings an old one up to date, and carries on with what was under way. */
  wake(): Promise<Result<void>>;
  /** Every ClientCommand with a key. It answers as soon as the command is saved, and never waits for a turn. send_turn gives { turnId }. */
  send(caller: Caller, command: ClientCommand): Promise<Result<unknown>>;
  /** The texts that are being written now. */
  writing(): readonly { messageId: MessageId; body: readonly MessagePart[] }[];
  /** The 30-day clean-up of the step log (DAT-7). What leaves `step_events` is plain JSON text in doors.store. Safe to call at any time. */
  cleanUp(): Promise<Result<void>>;
}

interface AgentModule {
  createAgentEngine(needs: AgentNeeds): AgentEngine;
}

export const builtAgent = async (): Promise<AgentModule> => {
  const path = join(HERE, ENTRY);
  if (!existsSync(path)) throw new Error(`not built: K01. There is no ${ENTRY}`);
  const found = (await import(/* @vite-ignore */ pathToFileURL(path).href)) as Partial<AgentModule>;
  if (!found.createAgentEngine) throw new Error(`not built: K01. ${ENTRY} has no createAgentEngine`);
  return found as AgentModule;
};
