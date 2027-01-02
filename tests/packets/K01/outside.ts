// The world around the engine: a model that follows a script, tools, money, people. It remembers what it was asked, and it outlives a crash.
import type {
  ActEffect,
  AgentId,
  AppError,
  Caller,
  ErrorCode,
  ModelRequest,
  PolicyInput,
  Ref,
  Result,
  Risk,
  Role,
  ServerEvent,
  SpendFor,
  UserId,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';
import { BADGES } from './file.ts';
import { HOUR, takes } from './power.ts';

export const WS = '0194a000-0000-7000-8000-00000000a001' as WorkspaceId;
export const OTHER_WS = '0194a000-0000-7000-8000-00000000b001' as WorkspaceId;
export const MEERA = '0194a000-0000-7000-8000-0000000000e1' as UserId;
export const LINA = '0194a000-0000-7000-8000-0000000000e2' as UserId;
export const DEV = '0194a000-0000-7000-8000-0000000000e3' as UserId;
export const MEERAS_AGENT = '0194a000-0000-7000-8000-0000000000f1' as AgentId;
/** A channel with Meera and Lina in it. Dev isn't. */
export const CHANNEL = '0194a000-0000-7000-8000-0000000000f9' as AgentId;
export const ROLES: Readonly<Record<UserId, Role>> = { [MEERA]: 'owner', [LINA]: 'member', [DEV]: 'member' };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const no = (code: ErrorCode, more: Partial<AppError> = {}): Result<never> => ({
  ok: false,
  error: { code, detail: `the fake says ${code}`, ...more },
});

/** What the model says to one request. With `forAnHour` it stops after the first half of its text and goes on an hour later. */
export interface Said {
  text?: string;
  calls?: readonly { name: string; args: unknown }[];
  forAnHour?: boolean;
}
export type Script = (request: ModelRequest) => Said;

/** Text that the person wrote, in the order it was given to the model. */
export const personsTexts = ({ messages }: ModelRequest): string[] =>
  messages.flatMap((m) => (m.role === 'user' ? [m.content] : []));
export const lastWords = (request: ModelRequest): string => personsTexts(request).at(-1) ?? '';
export const timesSaid = (request: ModelRequest, words: string): number =>
  personsTexts(request).join('\n').split(words).length - 1;
/** How many results of tools the model has read since the person's words. */
export const resultsSince = ({ messages }: ModelRequest, words: string): number => {
  const from = messages.findLastIndex((m) => m.role === 'user' && m.content.includes(words));
  return messages.slice(from + 1).filter((m) => m.role === 'tool').length;
};

export interface ToolCall {
  tool: string;
  args: unknown;
  key: string;
  signal: AbortSignal;
  caller: Caller;
}
export interface FakeTool {
  name: string;
  risk: Risk;
  run(call: ToolCall): Result<unknown> | Promise<Result<unknown>>;
  effect?: ActEffect & { title: string };
  /** Who gets this tool at all. Everybody, when it's left out. */
  isFor?(caller: Caller): boolean;
}

export const MAIL_EFFECT: ActEffect & { title: string } = {
  title: 'Send this email to 2 people?',
  yesLabel: 'Send to 2 people',
  destination: '2 people',
  account: { connectionId: BADGES.connectionId as never, label: 'meera@lantern.example' },
  recipients: [
    { address: 'kiran@northgate.example', as: 'to' },
    { address: 'lina@lantern.example', as: 'cc' },
  ],
  files: [],
  subject: BADGES.subject,
  body: BADGES.body,
  unusual: "Kiran wasn't on the earlier emails.",
};
export const PAGE = 'The glasshouse in Jaipur holds 140 people.';

/** Takes an hour. One that heeds the stop signal ends at once when it comes, the other one doesn't look at it. */
export const anHour = async ({ signal }: { signal: AbortSignal }, heeds: boolean): Promise<Result<unknown>> => {
  const stopped = new Promise<void>((done) => signal.addEventListener('abort', () => done()));
  await (heeds ? Promise.race([takes(HOUR), stopped]) : takes(HOUR));
  return signal.aborted && heeds ? no('INTERNAL') : ok({ found: 'after an hour' });
};

export class Outside {
  script: Script = () => ({ text: 'Good morning.' });
  /** Whether the model ends at once when its signal says stop. */
  modelHeedsStop = true;
  /** Says no to a hold. `n` counts the holds from 1. */
  funds: (what: SpendFor, n: number) => AppError | undefined = () => undefined;
  readonly asks: ModelRequest[] = [];
  readonly calls: ToolCall[] = [];
  /** What left the house. Sending twice is two mails: the provider knows no key. */
  readonly outbox: unknown[] = [];
  readonly gateInputs: PolicyInput[] = [];
  readonly callers: Caller[] = [];
  readonly money: { what: 'hold' | 'settle' | 'free'; id: string; usd?: number; for?: SpendFor }[] = [];
  /** 'hold', 'model', 'settle' and 'tool web.read', in the order in which they happened. */
  readonly order: string[] = [];
  readonly told: ServerEvent[] = [];
  readonly files = new Map<string, Uint8Array>();
  /** What stands in an item, for doors.files. */
  readonly bodies = new Map<Ref, string>();
  /** What the bus answered, by key. It does the same key once. */
  readonly done = new Map<string, Result<unknown>>();
  /** Calls that would wake a computer. */
  hands = 0;
  /** Things with one owner: a person, or a channel. Others are told that there's nothing there. */
  readonly owned = new Map<Ref, UserId | AgentId>();
  private lastId = 0;
  private readonly tools = new Map<string, FakeTool>();

  constructor() {
    this.give({ name: 'web.read', risk: 'read', run: () => ok({ untrusted: true, title: 'Halls', text: PAGE }) });
    this.give({
      name: 'mail.send',
      risk: 'consequential',
      effect: MAIL_EFFECT,
      run: ({ args }) => ok({ id: `sent-${this.outbox.push(args)}` }),
    });
  }

  give(tool: FakeTool): void {
    this.tools.set(tool.name, tool);
  }
  tool(name: string): FakeTool | undefined {
    return this.tools.get(name);
  }
  toolNames(): string[] {
    return [...this.tools.keys()];
  }
  callsOf(name: string): ToolCall[] {
    return this.calls.filter((call) => call.tool === name);
  }
  /** In the form of a ULID, and never the same one again, also after a crash. */
  nextId(): string {
    this.lastId += 1;
    return `01KE${String(this.lastId).padStart(22, '0')}`;
  }

  /** May they see it? By themselves, or through their own agent. A channel's agent sees the channel's, and nothing of its members. */
  sees({ by }: Caller, owner: string): boolean {
    if (by.kind === 'agent') return by.id === owner || (by.id === MEERAS_AGENT && owner === MEERA);
    if (owner === CHANNEL) return by.id === MEERA || by.id === LINA;
    return by.id === owner || (by.id === MEERA && owner === MEERAS_AGENT);
  }
}

export const byPerson = (id: UserId, more: Partial<Caller> = {}): Caller => ({
  workspaceId: WS,
  by: { kind: 'person', id },
  onBehalfOf: id,
  role: ROLES[id] ?? 'guest',
  via: 'web',
  traceId: 'trace-1',
  ...more,
});
