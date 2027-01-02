// The shape of the Lantern Events fixture workspace. It mirrors the type the F16 tests declare in
// tests/packets/F16/built.ts: every collection is a protocol contract type, and items/phones are Ref maps.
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
  MemoryItem,
  Millis,
  RecordRow,
  Ref,
  Task,
  UsageMonth,
  Watch,
  Workflow,
  Member,
  WorkspaceId,
} from '../../../protocol/src/index.ts';

export type WorldOptions = { at?: Millis; as?: string | null };

export interface LanternWorld {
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
}
