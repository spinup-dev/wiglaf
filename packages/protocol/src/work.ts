import type { AgentId, ApprovalId, ArtifactId, ChannelId, CommentId, ConnectionId, HandId, HelperId, Line, MemoryId, MessageId, Millis, QuestionId, Ref, RunId, TaskId, TurnId, Usd, UserId, WatchId } from './ids.ts';
import type { PrivacyTier } from './policy.ts';

type __ContractImports = "import type { Line, AgentId, ApprovalId, ArtifactId, ChannelId, CommentId, ConnectionId, HandId, HelperId, MemoryId, MessageId, Millis, QuestionId, Ref, RunId, TaskId, TurnId, Usd, UserId, WatchId } from './ids.ts'; import type { PrivacyTier } from './policy.ts';";

/** 'checking' is the gate at work. 'unclear' is an act that stopped halfway: only a person can say what happened.
 *  A turn never waits for a person. When a tool needs a yes, the turn is completed and the card waits by itself. */
export type TurnState = 'idle' | 'assembling' | 'calling_model' | 'checking' | 'running_tool' | 'completed' | 'failed' | 'unclear';
export type TurnOutcome = 'done' | 'failed' | 'aborted' | 'unclear';

// ---------------------------------------------------------------- chats
export interface Chat { id: ChannelId; agentId: AgentId; kind: 'main' | 'temporary'; title: string; endsAt?: Millis }   // a temporary one leaves nothing behind
export type Author = { kind: 'person'; id: UserId } | { kind: 'agent'; id: AgentId; helperId?: HelperId; for?: UserId } | { kind: 'guest'; name: string };
export type MessagePart =
  | { kind: 'text'; text: string }                           // Markdown. Pictures in it load only from our own files
  | { kind: 'did'; line: Line; seconds: number }           // "Read 2 emails, checked the budget"
  | { kind: 'item'; ref: Ref }                               // drawn as that item's card
  | { kind: 'approval'; approvalId: ApprovalId }
  | { kind: 'receipt'; line: Line; at: Millis };           // in a channel: what became of an act
export interface ChatMessage {
  id: MessageId; author: Author; parts: readonly MessagePart[];
  state: 'streaming' | 'complete' | 'stopped' | 'failed' | 'removed';
  turnId?: TurnId; modelUsed?: string; at: Millis;
  replyTo?: MessageId; reactions?: readonly { mark: string; by: readonly UserId[] }[];   // a vote is a mark such as 'vote:glasshouse'
}

// ---------------------------------------------------------------- tasks
export type TaskStatus = 'suggested' | 'working' | 'needs_input' | 'ready_for_review' | 'resolved' | 'failed';
export type Reconciliation = 'pending' | 'resolved' | 'rolled_back';
/** 'it_happened' ends in 'resolved', 'it_did_not' in 'rolled_back'. Neither does the act again: asking again makes a new card.
 *  The third button, "Look in Sent", is a link and decides nothing. */
export type ReconcileChoice = 'it_happened' | 'it_did_not';

export interface TaskStep { title: string; found?: string; state: 'open' | 'now' | 'done' | 'dropped' }
export interface TaskQuestion { id: QuestionId; question: string; options: { label: string; detail?: string }[]; recommended?: number }
export interface Task {
  id: TaskId; title: string; summary?: string; status: TaskStatus;
  helperId?: HelperId; startedBy: { kind: 'person'; id: UserId } | { kind: 'watch'; id: WatchId } | { kind: 'agent' };   // 'agent': it suggested this itself
  line?: Line;                                             // "3 quotes, held until Friday", when no run says more
  waitingOn?: { who: string; since: Millis };              // someone outside. The task then stands under "Waiting on someone else"
  reconciliation?: Reconciliation;
  /** What the two answers and the link need, also after a reload. */
  unclear?: { turnId: TurnId; tool: string; question: string; lookAt?: string };
  steps: TaskStep[]; question?: TaskQuestion; approvalId?: ApprovalId; results: Ref[];
  notes: { by: HelperId; at: Millis; text: string }[];     // "Two orders have no date. I've left them out..."
  repeats?: { watchId: WatchId; words: string };           // "Every Tuesday at 8"
  spentUsd: Usd; capUsd?: Usd; createdAt: Millis; updatedAt: Millis;
  dueAt?: Millis;                                          // "Yours to do": a task without a helper, for the person alone
  /** Only while it's 'suggested': why now, and what would happen after Start. `from` is the mail, event or row it was found in. */
  suggestion?: { why: string; because?: string; from: Ref; would: readonly string[] };
}
/** The number on Tasks, and in "9 open, 3 need you". Open: every task that isn't suggested or resolved.
 *  Need you: an unclear act, a question, or a card that waits. Counted once for each task. */
export interface TaskCounts { open: number; needYou: number }

// ---------------------------------------------------------------- helpers
/** The five trades and the main agent itself. Each one has one color and one sign on its shield, everywhere. */
export const TRADES = ['main', 'web', 'code', 'numbers', 'writing', 'people'] as const;
export type Trade = (typeof TRADES)[number];
export type Face = 'here' | 'working' | 'needs_you' | 'not_sure' | 'not_looking' | 'resting';

export interface Helper {
  id: HelperId; owner: UserId | 'everyone';
  name: string; trade: Trade;
  job: string;                                             // "Reads websites and finds people, places and prices."
  short: string;                                           // "Reads the web", on the phone and in channels
  instructions: string; tools: string[]; connections: ConnectionId[]; modelClass: 'frontier' | 'triage' | 'vision';
  capUsd: Usd; paused: boolean; archivedAt?: Millis;
}

export type RunState = 'queued' | 'working' | 'needs_you' | 'paused' | 'done' | 'failed' | 'stopped';
/** The face follows the run. Two things win over this table: while a person has control it's 'not_looking',
 *  and while an act is unclear it's 'not_sure'. A helper with no run is 'resting'. */
export const FACE_OF = { queued: 'here', working: 'working', needs_you: 'needs_you', paused: 'resting', done: 'here', failed: 'not_sure', stopped: 'resting' } as const satisfies Record<RunState, Face>;

/** What a live window shows. Frames are never stored: a lost one is replaced by the next.
 *  The left bar's words come from the kind: browser "On a website", code "Running checks", sheet "Filling a sheet", doc "Writing", chart "Drawing charts". */
export type TileFrame =
  | { kind: 'steps'; steps: TaskStep[] }
  | { kind: 'browser'; imageUrl: string; width: number; height: number; pointer?: { x: number; y: number }; address: string }
  | { kind: 'code'; file: string; hunk: string; checks?: { passed: number; total: number } }
  | { kind: 'sheet'; sheet: string; cells: { a1: string; value: string }[]; selection: string }
  | { kind: 'doc'; title: string; tail: string }
  | { kind: 'chart'; points: number[]; label: string; value: string };

export interface HelperRun {
  id: RunId; helperId: HelperId; taskId: TaskId; state: RunState;
  line: Line;                                              // "Reading portfolio 4 of 9", the same words on the web and the phone
  stepsDone: number; stepsTotal: number; viewKind: TileFrame['kind']; viewRef?: Ref; handId?: HandId;
  spentUsd: Usd; capUsd: Usd; startedAt?: Millis; endedAt?: Millis;
}

// ---------------------------------------------------------------- things that run by themselves
export type WatchKind = 'morning_brief' | 'check_in' | 'day_end' | 'mail' | 'chat' | 'calendar' | 'code' | 'web_page' | 'time';
export interface Watch {
  id: WatchId; kind: WatchKind; title: string;             // "Watch hotel prices"
  personId: UserId; helperId?: HelperId; connectionId?: ConnectionId;
  instruction: string;                                     // what to do, in the person's own words
  cron: string; timeZone: string; words: string;           // "Every hour, under ₹6,000"
  condition?: { of: string; is: 'under' | 'over' | 'changed' | 'contains'; value?: string | number };   // checked by code. No model is asked when it doesn't hold
  config: Record<string, unknown>;                         // for 'web_page': { url }
  dailyModelCalls: number;                                 // an empty check doesn't count
  enabled: boolean; nextRunAt?: Millis; lastRunAt?: Millis; lastError?: string;
}

// ---------------------------------------------------------------- files
export const ARTIFACT_KINDS = ['doc', 'sheet', 'slide', 'site', 'whiteboard', 'design', 'design_system', 'dashboard', 'motion', 'code', 'file'] as const;
/** 'file' is anything a person sent in or a helper found (a picture, a PDF). It has a viewer and no editor. */
export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

/** What a person points at. Only that part may change. */
export type Anchor =
  | { kind: 'doc'; blockId: string; range?: [number, number] }
  | { kind: 'sheet'; sheet: string; a1: string }
  | { kind: 'slide'; slideId: string; elementId?: string }
  | { kind: 'site'; selector: string }
  | { kind: 'design' | 'whiteboard'; nodeIds: string[] }
  | { kind: 'design_system'; token: string }
  | { kind: 'dashboard'; chartId: string }
  | { kind: 'motion'; sceneId: string }
  | { kind: 'code'; path: string; lines: [number, number] }
  | { kind: 'file'; page?: number; box?: [number, number, number, number] };

export interface Artifact {
  id: ArtifactId; kind: ArtifactKind; title: string; hash: string; version: number; privacy: PrivacyTier;
  /** Left out for something a person sent in. */
  producer?: TurnId; madeBy: string;
  mime?: string; bytes?: number;                           // for 'file'
  publishedUrl?: string; pinned: boolean; updatedAt: Millis;
}
/** Going back to an old one makes a new version with the same hash, so the number is the key and the hash isn't. */
export interface ArtifactVersion { n: number; hash: string; by: string; at: Millis; line?: string; restoredFrom?: number }
export interface ArtifactComment {
  id: CommentId; artifactId: ArtifactId; version: number; anchor: Anchor; author: Author; body: string;
  kind: 'change' | 'comment';                              // a change is for a helper to do, a comment is for people
  state: 'open' | 'applied' | 'dismissed'; replyTo?: CommentId; at: Millis;
}

// ---------------------------------------------------------------- memory
export interface MemoryItem {
  id: MemoryId; scope: 'workspace' | 'channel' | 'helper'; helperId?: HelperId; topic: string; content: string;
  isGuess: boolean; source: Ref | 'you_said_it'; privacy: PrivacyTier; createdAt: Millis; updatedAt: Millis;
}
