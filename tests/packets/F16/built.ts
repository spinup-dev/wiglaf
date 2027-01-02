// What F16 builds, as its tests call it. Everything else inside packages/testkit/world and tests/fixtures is the builder's own.
//
// packages/testkit/world/index.ts
//   makeLanternWorld(options?: WorldOptions): LanternWorld
//     Builds the Lantern Events workspace from design/story.json at the given clock `at` (default 2027-01-05T09:10:00+05:30)
//     and signed-in person `as` (default 'Meera'). Pure, JSON-serializable, byte-for-byte deterministic on every call.
//   queryWorld(world: LanternWorld, query: ScreenQuery): unknown
//     Runs a read-only command (`risk === 'read'` in COMMANDS) against `world` alone (no network, no model) and returns data
//     matching that command's contract output schema. Throws on non-read or unknown commands.
//   mockupFaults(input: MockupCheckInput): string[]
//     KIT-6 rule check: finds every name, email, amount, date and time on the mockups in `story`, and reports each value not
//     grounded in `story` as well as each word/field in `story` that no field of `contracts` can hold.
//
// tests/fixtures/screens/<Id>.json
//   The nine recorded LiveScreen answers named under `recorded` in design/screens.json:
//     LiveCall, LiveDev, LiveAsk, LiveWhy, PhoneLiveCab, PhoneLiveWhy, PhoneLiveAlarm, PhoneLiveAsk, PhoneLiveNight.
//   Each passes the contracts/protocol/screen.ts shape & semantics and draws using only data from makeLanternWorld({ at, as }).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  Approval,
  Artifact,
  Base,
  Billing,
  Brief,
  CalendarEvent,
  Channel,
  ChatMessage,
  Computer,
  Connection,
  Helper,
  HelperRun,
  Invitation,
  LogLine,
  MailLine,
  Member,
  MemoryItem,
  Millis,
  RecordRow,
  Ref,
  ScreenQuery,
  Task,
  UsageMonth,
  Watch,
  Workflow,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';

export const HERE = join(import.meta.dirname, '../../..');
/** Tuesday, January 5, 2027, 9:10 AM in Asia/Kolkata — the default clock of Lantern Events. */
export const DEFAULT_AT: Millis = Date.parse('2027-01-05T09:10:00+05:30');

export type WorldOptions = {
  at?: Millis;
  as?: string | null;
};

export type LanternWorld = {
  workspace: {
    id: WorkspaceId;
    name: string;
    timeZone: string;
    money: string;
    plan: Billing['plan'];
    at: Millis;
    as: string | null;
  };
  people: readonly Member[];
  invitations: readonly Invitation[];
  helpers: readonly Helper[];
  tasks: readonly Task[];
  runs: readonly HelperRun[];
  approvals: readonly Approval[];
  mail: readonly MailLine[];
  calendar: readonly CalendarEvent[];
  files: readonly Artifact[];
  channels: readonly Channel[];
  messages: readonly ChatMessage[];
  computers: readonly Computer[];
  watches: readonly Watch[];
  workflows: readonly Workflow[];
  connections: readonly Connection[];
  memory: readonly MemoryItem[];
  activity: readonly LogLine[];
  usage: UsageMonth;
  billing: Billing;
  brief: Brief | null;
  bases: readonly Base[];
  records: readonly RecordRow[];
  items: Readonly<Record<Ref, unknown>>;
  phones: Readonly<Record<Ref, string>>;
};

export type MockupCheckInput = {
  mockups: Readonly<Record<string, string>>;
  story: Readonly<Record<string, unknown>>;
  contracts: Readonly<Record<string, string>>;
};

export type WorldDoor = {
  makeLanternWorld: (options?: WorldOptions) => LanternWorld;
  queryWorld: (world: LanternWorld, query: ScreenQuery) => unknown;
  mockupFaults: (input: MockupCheckInput) => string[];
};

export type ScreenMeta = {
  id: string;
  on: 'web' | 'phone';
  title: string;
  route: string;
  width: number;
  height: number;
  at: string;
  as: string | null;
  state: string;
  live?: boolean;
  recorded?: string;
};

const WORLD_DOOR = 'packages/testkit/world/index.ts';
const DOOR_EXPORTS: (keyof WorldDoor)[] = ['makeLanternWorld', 'queryWorld', 'mockupFaults'];

export const worldDoor = async (): Promise<WorldDoor> => {
  const path = join(HERE, WORLD_DOOR);
  if (!existsSync(path)) throw new Error(`not built: F16. There is no ${WORLD_DOOR}`);
  const loaded = (await import(/* @vite-ignore */ pathToFileURL(path).href)) as Partial<WorldDoor>;
  const missing = DOOR_EXPORTS.find((name) => typeof loaded[name] !== 'function');
  if (missing) throw new Error(`not built: F16. ${WORLD_DOOR} gives no ${missing}`);
  return loaded as WorldDoor;
};

export const loadScreens = (): ScreenMeta[] =>
  (JSON.parse(readFileSync(join(HERE, 'design/screens.json'), 'utf8')) as { screens: ScreenMeta[] }).screens;

export const loadStory = (): Record<string, unknown> =>
  JSON.parse(readFileSync(join(HERE, 'design/story.json'), 'utf8')) as Record<string, unknown>;

export const readRecorded = (relPath: string): unknown => {
  const full = join(HERE, relPath);
  if (!existsSync(full)) throw new Error(`not built: F16. There is no ${relPath}`);
  return JSON.parse(readFileSync(full, 'utf8')) as unknown;
};
