import type {
  ActEffect,
  ActorKey,
  AgentId,
  ApprovalId,
  Caller,
  ConnectionId,
  HandId,
  Helper,
  HelperId,
  LiveScreen,
  Moment,
  Ref,
  TaskId,
  ToolSchema,
  UserId,
  Watch,
  WorkspaceId,
} from '../../protocol/src/index.ts';
import { NOW } from './core.ts';

export const WS = 'ws-fake' as WorkspaceId;
export const WS_B = 'ws-fake-b' as WorkspaceId;
export const USER = 'user-fake' as UserId;
export const USER_B = 'user-fake-b' as UserId;
export const AGENT = 'agent-fake' as AgentId;
export const HAND = 'hand-fake' as HandId;
export const HAND_B = 'hand-fake-b' as HandId;
export const CONNECTION = 'conn-1' as ConnectionId;
const HELPER = 'helper-fake' as HelperId;
export const TASK = 'task-fake' as TaskId;
export const APPROVAL = 'approval-fake' as ApprovalId;
export const APPROVAL_B = 'approval-fake-b' as ApprovalId;
export const REF = 'item://docs/doc/fake-1' as Ref;

export const sampleCaller = (overrides: Partial<Caller> = {}): Caller => ({
  workspaceId: WS,
  by: { kind: 'person', id: USER },
  onBehalfOf: USER,
  role: 'owner',
  via: 'web',
  traceId: 'trace-1',
  ...overrides,
});

export const sampleActorKey = (): ActorKey => ['agent', WS, AGENT];

export const sampleToolSchema = (): ToolSchema => ({
  name: 'fake.tool',
  description: 'A fake tool',
  inputSchema: { type: 'object' },
});

export const sampleEffect = (): ActEffect => ({
  yesLabel: 'Do the fake act',
  destination: 'nowhere',
  recipients: [],
  files: [],
});

export const sampleMoment = (): Moment => ({
  userId: USER,
  workspaceId: WS,
  at: NOW,
  timeZone: 'Asia/Kolkata',
  partOfDay: 'morning',
  on: 'web',
  width: 1280,
  hands: 'free',
  why: { kind: 'opened' },
  waiting: [],
  working: [],
  habits: [],
});

export const sampleScreen = (): LiveScreen => ({
  id: 'screen-fake' as LiveScreen['id'],
  catalog: 'parts@1',
  why: 'opened',
  title: 'Fake screen',
  queries: {},
  parts: [],
  chips: [],
  madeFrom: [],
  picks: {},
  privacy: 'private_no_train',
  madeBy: 'rules',
  madeAt: NOW,
  kept: false,
});

export const sampleWatch = (): Watch => ({
  id: 'watch-fake' as Watch['id'],
  kind: 'morning_brief',
  title: 'Morning brief',
  personId: USER,
  instruction: 'Tell me what matters today',
  cron: '30 7 * * *',
  timeZone: 'Asia/Kolkata',
  words: 'Every morning',
  config: {},
  dailyModelCalls: 0,
  enabled: true,
});

export const sampleTask = () => ({
  id: TASK,
  title: 'Compare three venues',
  status: 'working' as const,
  startedBy: { kind: 'person' as const, id: USER },
  steps: [],
  results: [],
  notes: [],
  spentUsd: 0,
  createdAt: NOW,
  updatedAt: NOW,
});

export const sampleHelper = (): Helper => ({
  id: HELPER,
  owner: USER,
  name: 'Fixer',
  trade: 'code',
  job: 'Fixes things',
  short: 'Fixes things',
  instructions: 'Be careful',
  tools: [],
  connections: [],
  modelClass: 'triage',
  capUsd: 1,
  paused: false,
});
