import type {
  Approval,
  Artifact,
  Base,
  Billing,
  Brief,
  CalendarEvent,
  CardModel,
  Channel,
  ChatMessage,
  Computer,
  Connection,
  DayItem,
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
  Task,
  UsageMonth,
  Watch,
  Workflow,
  WorkspaceId,
} from '../../protocol/src/index.ts';

export type WorldOptions = {
  /** The time on the clock. Left out: Tuesday, January 5, 2027, 9:10 AM in Kolkata. */
  at?: Millis;
  /** Who is signed in, by first or full name. Left out: Meera. null: nobody. */
  as?: string | null;
};

/** Lantern Events at one minute, as one person sees it. Plain data: it can be written to JSON and read back. */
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
  /** What runs by itself this week, as the schedule draws it. The person's own events are in `calendar`. */
  days: readonly DayItem[];
  files: readonly Artifact[];
  channels: readonly Channel[];
  /** What was said in march-launch. */
  messages: readonly ChatMessage[];
  /** What was said in the person's own lasting chat. */
  chat: readonly ChatMessage[];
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
  /** How many helpers work on things this person can't open. A number, and nothing of what they do. */
  moreRuns: number;
  /** The plain card of everything that has an address. */
  items: Readonly<Record<Ref, CardModel>>;
  /** The number behind a "Call" button. The story has none, so these are numbers nobody can have. */
  phones: Readonly<Record<Ref, string>>;
};
