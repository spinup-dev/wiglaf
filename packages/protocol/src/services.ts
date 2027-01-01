/** The doors between our own packages. The comment after each names the packet that owns it and the function that makes it.
 *
 *  F02 writes each package's first index.ts with that function and its full type. Until the owner is done it gives back
 *  { ok: false, error: { code: 'INTERNAL', detail: 'not built: K05' } }, or throws those words where a function has no Result, and packages/testkit has a fake of every door. An owner may add to a type here, never change it.
 *  Everything a function needs comes in as its one argument (other doors, ports, a clock). CREATED_BY below is the whole list,
 *  and each program's `compose/` folder is the only place that puts the real ones together. */

import type { CommandSpec } from './command-spec.ts';
import type { ExportAs } from './commands-make.ts';
import type { HandKind, Lease, MachineSize, SandboxTier } from './compute.ts';
import type { HandFrame, HandInput, PictureSignal, Takeover } from './computer.ts';
import type { AppError, Result } from './errors.ts';
import type { ActorKey, AgentId, ApprovalId, ArtifactId, ConnectionId, DeviceId, HandId, HelperId, InvitationId, Language, LiveScreenId, MemoryId, Ref, RunId, Sha256, TaskId, TurnId, Usd, UserId, WorkflowId, WorkflowRunId, WorkspaceId } from './ids.ts';
import type { HarnessProfile, ModelCandidate, ModelMessage, ModelRequest, ModelRouter, SourceRead, TaskClass, ToolSchema } from './models.ts';
import type { ActEffect, ActReceipt, ActRequest, Approval, PolicyDecision, PolicyInput, PrivacyTier, Right, Risk, Role, StandingRule } from './policy.ts';
import type { Audit, Budget, ChannelAdapter, FileStore, Mailer, Notifier, Payments, SearchIndex, SpeechWriter, Vault } from './ports.ts';
import type { Habit, LiveScreen, Moment, ScreenMaker } from './screen.ts';
import type { ClientCommand, CommandAnswer } from './wire.ts';
import type { Artifact, ArtifactComment, ArtifactKind, ArtifactVersion, Chat, ChatMessage, Helper, HelperRun, MemoryItem, Task, TileFrame, Watch } from './work.ts';
import type { Workflow, WorkflowRun, WorkflowStepRun } from './workflow.ts';

type __ContractImports = "import type { Language, ActorKey, AgentId, ApprovalId, ArtifactId, ConnectionId, DeviceId, HandId, HelperId, InvitationId, LiveScreenId, MemoryId, Ref, RunId, Sha256, TaskId, TurnId, Usd, UserId, WorkflowId, WorkflowRunId, WorkspaceId } from './ids.ts'; import type { AppError, Result } from './errors.ts'; import type { ActReceipt, ActRequest, ActEffect, Approval, PolicyDecision, PolicyInput, PrivacyTier, Right, Risk, Role, StandingRule } from './policy.ts'; import type { HandKind, Lease, MachineSize, SandboxTier } from './compute.ts'; import type { HandFrame, HandInput, PictureSignal, Takeover } from './computer.ts'; import type { Artifact, ArtifactComment, ArtifactKind, ArtifactVersion, Chat, ChatMessage, Helper, HelperRun, MemoryItem, Task, TileFrame, Watch } from './work.ts'; import type { HarnessProfile, ModelCandidate, ModelMessage, ModelRequest, ModelRouter, SourceRead, TaskClass, ToolSchema } from './models.ts'; import type { Habit, LiveScreen, Moment, ScreenMaker } from './screen.ts'; import type { Audit, Budget, ChannelAdapter, FileStore, Mailer, Notifier, Payments, SearchIndex, SpeechWriter, Vault } from './ports.ts'; import type { Workflow, WorkflowRun, WorkflowStepRun } from './workflow.ts'; import type { CommandSpec } from './command-spec.ts'; import type { ExportAs } from './commands-make.ts'; import type { ClientCommand, CommandAnswer } from './wire.ts';";

// ---------------------------------------------------------------- who is asking, and may they
/** Made once at the edge (K03 a session, K27 a messaging app, E05 an API key, K01 an agent's own turn) and passed on. Never built again further in. */
export interface Caller {
  workspaceId: WorkspaceId;
  by: { kind: 'person'; id: UserId } | { kind: 'agent'; id: AgentId; helperId?: HelperId };
  onBehalfOf: UserId; role: Role;
  via: 'web' | 'phone' | 'desktop' | 'chat_app' | 'api' | 'schedule' | 'workflow' | 'turn';
  traceId: string;
}
export interface Access {                                                                                       // K21 createAccess
  /** The only answer to "may they". Something they can't see gives NOT_FOUND, a right they lack gives NOT_ALLOWED. */
  require(caller: Caller, right: Right, on?: Ref | ActorKey): Promise<Result<void>>;
  /** Shuts every door of a person in a workspace: sockets, tokens, schedules, sign-ins. */
  shut(ws: WorkspaceId, user: UserId): Promise<void>;
}
export interface Sessions {                                                                                     // K03 createSessions
  caller(request: Request, ws?: WorkspaceId): Promise<Result<Caller>>;
  end(user: UserId, which: DeviceId | 'all'): Promise<void>;
  /** The first sign-in makes, in one transaction: a personal workspace, its owner, the agent, the five helpers, the settings.
   *  With an invitation it makes no workspace: they get their place, their agent and their settings in that one. A guest gets no agent. */
  welcome(user: UserId, timeZone: string, language: Language, invitation?: InvitationId): Promise<Result<{ ws: WorkspaceId; agent?: AgentId }>>;
}
export interface PolicyGate { decide(input: PolicyInput): Promise<PolicyDecision> }                             // K09 createPolicyGate
export interface Redactor {                                                                                     // K10 createRedactor
  clean(text: string): { text: string; found: readonly { kind: 'key' | 'card' | 'government' | 'health' | 'money' | 'family'; at: readonly [number, number] }[] };
  stream(): TransformStream<string, string>;                                                                    // also finds a secret that's cut in two
}
export interface NetGuard { fetch(url: string, init?: RequestInit & { allow?: readonly string[] }): Promise<Result<Response>> }   // K07 createNetGuard

// ---------------------------------------------------------------- commands
/** Looks the command up, checks the input, the right and the gate, writes the log, runs it, and keeps the answer under the key. Nothing runs a command around it. */
export interface CommandBus {                                                                                   // F09 createCommandBus
  run(caller: Caller, commandId: string, input: unknown, idempotencyKey: string): Promise<CommandAnswer>;
  list(): readonly ({ id: string; version: string } & CommandSpec<unknown, unknown>)[];
}
/** What the gateway may ask an actor. The socket takes the same. */
export interface ActorDoor {                                                                                    // K02 createActorDoor
  send(to: ActorKey, caller: Caller, command: ClientCommand): Promise<Result<unknown>>;
  run(to: ActorKey, caller: Caller, commandId: string, input: unknown, idempotencyKey: string): Promise<CommandAnswer>;
  /** From one agent to another. See ActRequest. */
  request(to: ActorKey, ask: ActRequest): Promise<Result<void>>;
  receipt(to: ActorKey, receipt: ActReceipt): Promise<Result<void>>;
  drop(user: UserId, why: AppError): Promise<void>;
  destroy(key: ActorKey): Promise<Result<void>>;
}

// ---------------------------------------------------------------- the turn: models, prompt, tools, memory
export interface ModelCatalog {                                                                                 // K06 createModelCatalog
  /** In the order to try them: the person's own key, a key shared in the workspace, then ours. Never a colleague's own. */
  candidates(ws: WorkspaceId, user: UserId, task: TaskClass): Promise<readonly ModelCandidate[]>;
  profile(modelId: string): HarnessProfile;
  refresh(): Promise<Result<{ models: number }>>;
}
export interface PromptBuilder {                                                                                // K17 createPromptBuilder
  build(p: { productId: string; version: string; fixedTools: readonly ToolSchema[]; instructions: string; memory: readonly MemoryItem[]; plan?: string; history: readonly ModelMessage[]; message: ModelMessage; language: Language; profile: HarnessProfile }): { messages: readonly ModelMessage[]; stablePrefixHash: Sha256 };
  shorten(history: readonly ModelMessage[], ask: (r: ModelRequest) => Promise<Result<string>>): Promise<Result<readonly ModelMessage[]>>;
  /** Wraps text from outside and marks it as information. */
  outside(text: string, from: string): string;
}
/** One tool, whoever made it: a command of a block, a connection's own, an MCP server's, a plugin's. */
export interface Tool {
  readonly name: string; readonly version: string; readonly risk: Risk; readonly schema: ToolSchema;
  effect(args: unknown): Promise<Result<ActEffect & { title: string }>>;
  call(args: unknown, o: { idempotencyKey: string; signal: AbortSignal }): Promise<Result<{ value: unknown; sources: readonly SourceRead[]; savedAs?: Ref }>>;
}
export interface ToolBox {                                                                                      // K15 createToolBox
  fixed(): readonly ToolSchema[];
  find(words: string, caller: Caller, limit: number): Promise<readonly { name: string; line: string }[]>;
  get(name: string, caller: Caller): Promise<Result<Tool>>;
}
export interface Connector {                                                                                    // K24, K25, K26 createConnector
  readonly id: string; readonly scopes: readonly string[];
  tools(): readonly Tool[];
  /** What the person can narrow: folders, calendars, repos. */
  limits(id: ConnectionId): Promise<Result<readonly { id: string; label: string }[]>>;
  changes(id: ConnectionId, cursor: string | null): Promise<Result<{ cursor: string; items: readonly { ref: Ref; line: string }[] }>>;
  health(id: ConnectionId): Promise<Result<void>>;
}
export interface Memory {                                                                                       // K14 createMemory
  find(words: string, limit: number, about?: { helperId?: HelperId }): Promise<readonly MemoryItem[]>;
  save(item: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<Result<MemoryItem>>;
  fix(id: MemoryId, content: string): Promise<Result<MemoryItem>>;
  forget(id: MemoryId): Promise<Result<void>>;
}
export interface Quota { take(provider: string, n: number): Promise<Result<{ waitMs: number }>> }               // K16 createQuota

// ---------------------------------------------------------------- helpers, schedules, big jobs, workflows
export interface Runs {                                                                                         // K22 createRuns
  start(p: { helperId?: HelperId; taskId: TaskId; job: string; results: string; capUsd: Usd }): Promise<Result<HelperRun>>;
  control(id: RunId, to: 'pause' | 'continue' | 'stop'): Promise<Result<void>>;
  tell(id: RunId, text: string): Promise<Result<void>>;
  watch(id: RunId, on: boolean): void;
  frame(id: RunId, frame: TileFrame): void;                                                                     // dropped at once when nobody watches
}
export interface Watches {                                                                                      // K19 createWatches
  set(watch: Watch): Promise<Result<Watch>>; remove(id: Watch['id']): Promise<Result<void>>; runNow(id: Watch['id']): Promise<Result<{ taskId: TaskId }>>;
  pauseAll(user: UserId, paused: boolean): Promise<void>;
}
export interface Swarm { run(p: { taskId: TaskId; ask: string; capUsd: Usd; helpers: number }): Promise<Result<{ results: readonly Ref[]; checkedBy: RunId }>> }   // K28 createSwarm
export interface WorkflowEngine {                                                                               // K30 createWorkflowEngine
  start(id: WorkflowId, o: { trial: boolean; by: 'time' | 'event' | 'press' }): Promise<Result<WorkflowRun>>;
  resume(run: WorkflowRunId, approval: ApprovalId, outcome: 'approved' | 'denied' | 'expired'): Promise<Result<void>>;
  stop(run: WorkflowRunId): Promise<Result<void>>;
}

// ---------------------------------------------------------------- computers and browsers
export interface Need { keepsFiles: boolean; network: boolean; repo: boolean; windows?: boolean; graphics?: boolean }
export interface Hands {                                                                                        // S01 createHands
  pickTier(need: Need): SandboxTier;
  /** Limit, money, row, machine, address, in this order, so a crash leaves nothing running unseen. Waits until it runs. */
  take(p: { kind: HandKind; by: ActorKey; runId?: RunId; kept?: boolean; size?: MachineSize; fromSnapshot?: string }): Promise<Result<Lease>>;
  again(hand: HandId, by: ActorKey): Promise<Result<Lease>>;
  handOver(lease: Lease, to: ActorKey): Promise<Result<Lease>>;
  used(lease: Lease): Promise<Result<void>>;                                                                    // moves the idle stop
  stop(hand: HandId): Promise<Result<void>>; destroy(hand: HandId): Promise<Result<void>>;
  sweep(): Promise<{ strays: number; stopped: number }>;
}
export interface Control {                                                                                      // S05 createControl. Only the hand worker (S04) calls it, and it answers take_control, hand_back and hand_input
  ask(hand: HandId, reason: Takeover['reason'], turn?: TurnId): Promise<Result<Takeover>>;
  take(hand: HandId, user: UserId): Promise<Result<Takeover>>;
  input(id: Takeover['id'], user: UserId, input: readonly HandInput[]): Promise<Result<void>>;
  handBack(id: Takeover['id'], user: UserId, note?: string): Promise<Result<Takeover>>;
  /** Asked before every picture, text or key a helper gets. */
  helperMayLook(hand: HandId): Promise<boolean>;
}
export interface Pictures {                                                                                     // S09 createPictures
  watch(hand: HandId, user: UserId, width: number, signal: AbortSignal): AsyncIterable<HandFrame>;
  signal(hand: HandId, user: UserId, signal: PictureSignal): Promise<Result<PictureSignal | null>>;
  keep(hand: HandId, line: string): Promise<void>;                                                              // one small picture for the time line, after each step
}

// ---------------------------------------------------------------- files, search, making things
export interface Files {                                                                                        // K13 createFiles
  get(id: ArtifactId): Promise<Result<Artifact>>;
  read(ref: Ref, version?: number): Promise<Result<{ body: Uint8Array; hash: Sha256; artifact: Artifact }>>;
  /** `baseHash` is what the change was made on. When someone saved in between: CONFLICT, with what's there now. */
  save(p: { ref: Ref | null; kind: ArtifactKind; body: Uint8Array; title?: string; baseHash?: Sha256; privacy: PrivacyTier; producer?: TurnId; madeFrom?: readonly { ref: Ref; line: string }[]; line?: string }): Promise<Result<{ ref: Ref; hash: Sha256; version: number }>>;
  upload(p: { name: string; mime: string; body: ReadableStream<Uint8Array>; by: UserId }): Promise<Result<{ ref: Ref; name: string; type: string; bytes: number }>>;   // POST .../uploads. Checked before it's opened, private, 30 MB at most
  versions(id: ArtifactId, cursor?: string): Promise<{ rows: readonly ArtifactVersion[]; cursor?: string }>;
  goBack(id: ArtifactId, to: number): Promise<Result<{ hash: Sha256; version: number }>>;
}
export interface Exporter { readonly as: ExportAs; readonly kinds: readonly ArtifactKind[]; write(file: Artifact, body: Uint8Array): Promise<Result<Uint8Array>>; read?(body: Uint8Array): Promise<Result<Uint8Array>> }   // A05 createExporters
export interface Sites {                                                                                        // A04 createSites
  publish(p: { id: ArtifactId; version: number; slug: string; for: 'public' | 'workspace' | 'private'; approvalId: ApprovalId }): Promise<Result<{ url: string }>>;
  takeDown(id: ArtifactId): Promise<Result<void>>;
}
export interface ScreenChecker { check(screen: Partial<LiveScreen>, moment: Moment): { screen: LiveScreen | null; faults: readonly { part?: string; code: string }[] } }   // K31, beside createScreenMaker (ScreenMaker in screen.ts)

// ---------------------------------------------------------------- skills, plugins, companies, the plan
export interface Plugins {                                                                                      // X02 createPlugins
  install(p: { id: string; version: string; by: UserId; approvalId: ApprovalId }): Promise<Result<{ needsSignIn: boolean }>>;
  update(id: string, version: string, approvalId?: ApprovalId): Promise<Result<{ asksForMore: readonly string[] }>>;
  remove(id: string): Promise<Result<void>>;
}
export interface Scanner { scan(bundle: Uint8Array): Promise<Result<{ verdict: 'passed' | 'flagged' | 'blocked'; found: readonly { rule: string; path: string; line: string }[] }>>; takeBack(itemId: string, why: string): Promise<{ workspaces: number }> }   // X03 createScanner
export interface Retention { sweep(ws: WorkspaceId): Promise<Result<{ removed: number }>>; deleteWorkspace(ws: WorkspaceId, by: UserId): Promise<Result<{ jobId: string }>>; deletePerson(user: UserId, newOwners: Readonly<Record<WorkspaceId, UserId>>): Promise<Result<{ jobId: string }>> }   // E03 createRetention
export interface Plans { limits(ws: WorkspaceId): Promise<PlanLimits>; changed(ws: WorkspaceId): Promise<void> }   // E06 createPlans. Until G5, K03 and K11 read packages/billing/plans.json themselves
/** One row of `plans` in packages/billing/plans.json. `null`: no limit, and for `usdAMonth`: on request. With `aPerson`, the price, `monthUsd` and `dayUsd` are for each person.
 *  Messages, computer and browser are for each person on every plan. Storage and made apps are for everyone together. */
export interface PlanLimits { plan: 'free' | 'pro' | 'team' | 'company'; usdAMonth: Usd | null; aPerson: boolean; people: number | null; privateMessages: number | null; computerMs: number | null; browserMs: number | null; storageBytes: number | null; madeApps: number | null; monthUsd: Usd | null; dayUsd: Usd | null; taskUsd: Usd | null; has: readonly ('shared_channels' | 'plugins' | 'company')[] }
export interface Portability { exportAll(ws: WorkspaceId, user: UserId | 'everyone'): Promise<Result<{ jobId: string }>>; bringIn(user: UserId, from: Ref, of: 'chatgpt' | 'claude' | 'gemini' | 'ours'): Promise<Result<{ jobId: string }>> }   // E07 createPortability

/** Every door and port that `compose/` makes once and passes in. packages/testkit exports fakeDoors(): Doors. */
export interface Doors {
  access: Access; sessions: Sessions; gate: PolicyGate; redactor: Redactor; net: NetGuard; bus: CommandBus; actors: ActorDoor;
  router: ModelRouter; catalog: ModelCatalog; prompt: PromptBuilder; tools: ToolBox; connectors: readonly Connector[]; memory: Memory; quota: Quota;
  runs: Runs; watches: Watches; swarm: Swarm; workflows: WorkflowEngine; hands: Hands; control: Control; pictures: Pictures;
  store: FileStore; files: Files; exporters: readonly Exporter[]; sites: Sites; screens: ScreenMaker; screenChecker: ScreenChecker; search: SearchIndex;
  vault: Vault; budget: Budget; audit: Audit; notifier: Notifier; mailer: Mailer; speech: SpeechWriter; adapters: readonly ChannelAdapter[];
  plugins: Plugins; scanner: Scanner; retention: Retention; plans: Plans; payments: Payments; portability: Portability;
}
/** Which folder makes it, with which function, and whose it is. F02 makes the first index.ts of each folder from this list, and SHP-11 reads it. */
export const CREATED_BY = {
  access: ['packages/access', 'createAccess', 'K21'], sessions: ['services/gateway/src/auth', 'createSessions', 'K03'], gate: ['packages/policy', 'createPolicyGate', 'K09'],
  redactor: ['packages/redact', 'createRedactor', 'K10'], net: ['packages/net-guard', 'createNetGuard', 'K07'], bus: ['packages/block-kit', 'createCommandBus', 'F09'],
  actors: ['packages/socket', 'createActorDoor', 'K02'], router: ['packages/model-router', 'createModelRouter', 'K05'], catalog: ['packages/model-catalog', 'createModelCatalog', 'K06'],
  prompt: ['packages/prompt', 'createPromptBuilder', 'K17'], tools: ['packages/tools', 'createToolBox', 'K15'], connectors: ['packages/connectors/*', 'createConnector', 'K24, K25, K26'],
  memory: ['packages/memory', 'createMemory', 'K14'], quota: ['services/actors/src/quota', 'createQuota', 'K16'], runs: ['packages/runs', 'createRuns', 'K22'], watches: ['packages/watches', 'createWatches', 'K19'],
  swarm: ['packages/swarm', 'createSwarm', 'K28'], workflows: ['packages/workflow', 'createWorkflowEngine', 'K30'], hands: ['packages/sandbox', 'createHands', 'S01'],
  control: ['packages/browser', 'createControl', 'S05'], pictures: ['packages/hand-view', 'createPictures', 'S09'], store: ['packages/files', 'createFileStore', 'K13'], files: ['packages/files', 'createFiles', 'K13'],
  exporters: ['packages/exporters', 'createExporters', 'A05'], sites: ['apps/sites', 'createSites', 'A04'], screens: ['packages/screen-maker', 'createScreenMaker', 'K31'],
  screenChecker: ['packages/screen-maker', 'createScreenChecker', 'K31'], search: ['packages/search', 'createSearchIndex', 'K23'], vault: ['packages/vault', 'createVault', 'K08'],
  budget: ['packages/budget', 'createBudget', 'K11'], audit: ['packages/audit', 'createAudit', 'K12'], notifier: ['packages/notify', 'createNotifier', 'K20'], mailer: ['packages/notify', 'createMailer', 'K20'],
  speech: ['packages/speech', 'createSpeechWriter', 'C08'], adapters: ['services/gateway/src/channels/*', 'createAdapter', 'C01 to C07'], plugins: ['packages/plugins', 'createPlugins', 'X02'],
  scanner: ['packages/scanner', 'createScanner', 'X03'], retention: ['packages/retention', 'createRetention', 'E03'], plans: ['packages/billing', 'createPlans', 'E06'], payments: ['packages/billing', 'createPayments', 'E06'],
  portability: ['packages/portability', 'createPortability', 'E07'],
} as const satisfies Record<keyof Doors, readonly [folder: string, makes: string, packet: string]>;
/** The drivers are made the same way, by folder: createDriver() in packages/sandbox-zeish (S02), sandbox-quick (S03), sandbox-companion (D06),
 *  browser-cloud (S06), browser-fetch (S07) and browser-vm (S08). Hands and Control choose among them by `id`. */

// ---------------------------------------------------------------- what the platform's own blocks read and write
/** Rows that only the engine or a service writes. A block looks. */
export interface Seen<T, K> { list(filter?: Partial<T>, page?: { limit: number; cursor?: string }): Promise<{ rows: readonly T[]; cursor?: string }>; get(id: K): Promise<Result<T>> }
/** Rows that a block may change. `put` adds or replaces. */
export interface Kept<T, K> extends Seen<T, K> { put(row: T): Promise<Result<T>>; remove(id: K): Promise<Result<void>> }
/** The tables of the agent's own SQLite, for chat, tasks, approvals, helpers, schedule, live screens and workflows. */
export interface WorkStore {
  chats: Kept<Chat, Chat['id']>; messages: Seen<ChatMessage, ChatMessage['id']>; tasks: Kept<Task, TaskId>; approvals: Seen<Approval, ApprovalId>; standingRules: Kept<StandingRule, string>;
  runs: Seen<HelperRun, RunId>; schedules: Seen<Watch, Watch['id']>; screens: Kept<LiveScreen, LiveScreenId>; habits: Kept<Habit, Habit['id']>; comments: Kept<ArtifactComment, ArtifactComment['id']>;
  workflows: Kept<Workflow, WorkflowId>; workflowRuns: Seen<WorkflowRun & { steps: readonly WorkflowStepRun[] }, WorkflowRunId>;
  /** Tells the engine, for what only it may do: a yes, a stop, a new turn. */
  send(command: ClientCommand): Promise<Result<unknown>>;
}
/** Postgres, already inside withWorkspace() for this caller, so the row rules hold. `helpers` is here because both agents and people list them.
 *  A platform block that needs another table writes a small adapter on `query`. */
export interface SharedStore { helpers: Kept<Helper, HelperId>; query<T>(sql: string, args?: readonly unknown[]): Promise<readonly T[]> }
