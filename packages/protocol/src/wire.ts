import type { HandInput, HandState } from './compute.ts';
import type { HandFrame, PictureSignal, PictureWay, TakeoverState, TerminalPiece } from './computer.ts';
import type { AppError, ErrorCode } from './errors.ts';
import type { AgentId, ApprovalId, ArtifactId, ChannelId, ConnectionId, HandId, Id, LiveScreenId, MessageId, Millis, QuestionId, Ref, RunId, TakeoverId, TaskId, TurnId, UserId, WorkspaceId } from './ids.ts';
import type { ApprovalStatus, PrivacyTier, Role } from './policy.ts';
import type { LiveScreen, MomentReason } from './screen.ts';
import type { ArtifactKind, ChatMessage, HelperRun, ReconcileChoice, TaskStatus, TileFrame, TurnOutcome } from './work.ts';

type __ContractImports = "import type { AgentId, ApprovalId, ArtifactId, ChannelId, ConnectionId, HandId, Id, LiveScreenId, MessageId, Millis, QuestionId, Ref, RunId, TakeoverId, TaskId, TurnId, UserId, WorkspaceId } from './ids.ts'; import type { AppError, ErrorCode } from './errors.ts'; import type { ApprovalStatus, PrivacyTier, Role } from './policy.ts'; import type { HandInput, HandState } from './compute.ts'; import type { HandFrame, PictureSignal, PictureWay, TakeoverState, TerminalPiece } from './computer.ts'; import type { LiveScreen, MomentReason } from './screen.ts'; import type { ArtifactKind, ChatMessage, HelperRun, ReconcileChoice, TaskStatus, TileFrame, TurnOutcome } from './work.ts';";

export const PROTOCOL_VERSION = 1;
/** Made when the person presses, and kept across retries, so a retry never acts twice. The actor keeps it in `done_commands` for 7 days. */
type Once = { idempotencyKey: string };

/** What a person's device sends. Everything that isn't about the running work or the live line itself is `run_command`. */
export type ClientCommand =
  | { type: 'resume'; lastSeq: number }
  | ({ type: 'run_command'; command: `${string}.${string}`; input: unknown } & Once)                       // one of COMMANDS, or a plugin's. Answered by command_answer
  | ({ type: 'send_turn'; channelId?: ChannelId; text: string; attachments?: Ref[]; replyTo?: MessageId; mentions?: string[]; beside?: LiveScreenId } & Once)   // in a room without channelId
  | ({ type: 'steer'; to: { turnId: TurnId } | { runId: RunId } | { taskId: TaskId }; text: string } & Once)   // "Tell Ledger something"
  | ({ type: 'abort_turn'; turnId: TurnId } & Once)
  | ({ type: 'decide_approval'; approvalId: ApprovalId; decision: 'approve' | 'deny'; argsHash: string; dontAskAgain?: boolean } & Once)
  | ({ type: 'revise_approval'; approvalId: ApprovalId; args: unknown } & Once)
  | ({ type: 'answer_question'; questionId: QuestionId; answer: { option: number } | { text: string } } & Once)
  | ({ type: 'reconcile'; turnId: TurnId; resolution: ReconcileChoice } & Once)
  | ({ type: 'control_run'; of: { runId: RunId } | { taskId: TaskId }; to: 'pause' | 'continue' | 'stop' } & Once)
  | ({ type: 'pause_everything'; what: 'helpers' | 'schedules'; paused: boolean } & Once)                  // "Pause all" over the live windows, "Pause everything" on Schedule
  | ({ type: 'open_screen'; why: Extract<MomentReason, { kind: 'opened' | 'asked' | 'arriving' }>; on: 'web' | 'phone' | 'desktop'; width: number } & Once)   // 'arriving' comes from the phone: only it knows where it is
  | ({ type: 'change_screen'; screenId: LiveScreenId; sentence: string } & Once)
  | ({ type: 'undo_screen'; screenId: LiveScreenId } & Once)
  | ({ type: 'keep_screen'; screenId: LiveScreenId; kept: boolean } & Once)                                // "Keep it". screen_changed then carries its address
  | ({ type: 'pick_choice'; screenId: LiveScreenId; partId: string; itemId: string; option: number | null } & Once)   // kept with the screen, and told to the agent with the next turn
  | ({ type: 'tick_item'; screenId: LiveScreenId; partId: string; itemId: string; done: boolean } & Once)
  | { type: 'watch_run'; runId: RunId; on: boolean }        // small live windows. Frames flow only while one is on the screen
  | { type: 'watch_hand'; handId: HandId; way: PictureWay; width: number }   // the large picture
  | { type: 'unwatch_hand'; handId: HandId }
  | { type: 'hand_signal'; handId: HandId; signal: PictureSignal }
  | ({ type: 'take_control'; handId: HandId } & Once)
  | ({ type: 'hand_back'; takeoverId: TakeoverId; note?: string } & Once)    // "Tell Fixer when you hand back"
  | { type: 'hand_input'; takeoverId: TakeoverId; n: number; input: readonly HandInput[] }   // only from the one who has control, in the order of n. Never stored, never logged
  | DocMessage;

/** Which packet answers each one. F02 checks that none is missing. */
export const ANSWERED_BY = {
  resume: 'K02', run_command: 'F09', send_turn: 'K01', steer: 'K01', abort_turn: 'K01', decide_approval: 'K01', revise_approval: 'K01',
  answer_question: 'K01', reconcile: 'K34', control_run: 'K22', pause_everything: 'K22', open_screen: 'B32', change_screen: 'B32', undo_screen: 'B32',
  keep_screen: 'B32', pick_choice: 'B32', tick_item: 'B32', watch_run: 'K22', watch_hand: 'S09', unwatch_hand: 'S09', hand_signal: 'S09',
  take_control: 'S04', hand_back: 'S04', hand_input: 'S04', doc_sync: 'A01', doc_update: 'A01', doc_here: 'A01',
} as const satisfies Record<ClientCommand['type'], string>;

/** Writing together, with the `doc` actor. `update` and `state` are Yjs, in base64. Both sides send the same three. */
export type DocMessage =
  | { type: 'doc_sync'; artifactId: ArtifactId; state: string }              // "this is what I have". The other side answers with what's missing
  | { type: 'doc_update'; artifactId: ArtifactId; update: string }
  | { type: 'doc_here'; artifactId: ArtifactId; who: string; at: unknown };   // whose cursor is where. Never stored

/** Stored in ui_events (`payload_json`), so each carries a seq and is replayed after a break. An event says what changed, and the client fetches it. */
export type StoredEvent = { seq: number; at: Millis } & (
  | { type: 'turn_started'; turnId: TurnId; channelId: ChannelId; taint: PrivacyTier; taskId?: TaskId; runId?: RunId }
  | { type: 'turn_completed'; turnId: TurnId; outcome: TurnOutcome; modelUsed: string }
  | { type: 'message_completed'; messageId: MessageId; channelId?: ChannelId }
  | { type: 'message_removed'; messageId: MessageId }
  | { type: 'reaction_changed'; messageId: MessageId }
  | { type: 'members_changed'; channel: AgentId }
  | { type: 'approval_required'; approvalId: ApprovalId; turnId?: TurnId; taskId?: TaskId }
  | { type: 'approval_closed'; approvalId: ApprovalId; status: Exclude<ApprovalStatus, 'pending'>; replacedBy?: ApprovalId }
  | { type: 'question_asked'; questionId: QuestionId; taskId: TaskId }
  | { type: 'question_answered'; questionId: QuestionId; taskId: TaskId }
  | { type: 'task_updated'; taskId: TaskId; status: TaskStatus }
  | { type: 'run_updated'; run: HelperRun }
  | { type: 'artifact_updated'; artifactId: ArtifactId; hash: string; kind: ArtifactKind }
  | { type: 'screen_ready'; screenId: LiveScreenId; why: MomentReason['kind'] }    // a new one is offered, never pushed in
  | { type: 'screen_changed'; screenId: LiveScreenId; kept: boolean; route?: string }
  | { type: 'turn_unclear'; turnId: TurnId; taskId: TaskId; tool: string }
  | { type: 'hand_changed'; handId: HandId; state: HandState | 'away'; paused: boolean }
  | { type: 'takeover_changed'; takeoverId: TakeoverId; handId: HandId; state: TakeoverState; by?: UserId; expiresAt: Millis }
  | { type: 'connection_changed'; connectionId: ConnectionId; status: 'active' | 'signed_out' | 'off' }
  | { type: 'changed'; event: `${string}.${string}`; ref: Ref }                    // what a block told with ctx.emit(), such as 'records.changed'
  | { type: 'error'; code: ErrorCode; turnId?: TurnId; retryAt?: Millis }
);

/** What became of a run_command, or of a POST to the same command. */
export type CommandAnswer<O = unknown> = { kind: 'done'; output: O } | { kind: 'waiting'; approvalId: ApprovalId } | { kind: 'failed'; error: Omit<AppError, 'detail'> };

/** Not stored. After a break the client gets one message_snapshot in place of the pieces it missed. */
export type LiveEvent =
  | { type: 'hello'; protocol: number; seq: number }
  | { type: 'replay_done'; seq: number }
  | { type: 'reload_needed' }                                // more than 500 events behind
  | { type: 'command_answer'; idempotencyKey: string; answer: CommandAnswer }
  | { type: 'token_delta'; turnId: TurnId; messageId: MessageId; delta: string; reasoning?: boolean }
  | { type: 'text_restart'; messageId: MessageId; keep: number }   // another model took over: keep this many letters, drop the rest
  | { type: 'message_snapshot'; messageId: MessageId; body: ChatMessage['parts']; state: 'streaming' | 'complete' }
  | { type: 'tool_status'; turnId: TurnId; tool: string; status: 'queued' | 'running' | 'done' | 'denied'; line?: string }
  | { type: 'screen_part'; screenId: LiveScreenId; n: number; part: LiveScreen['parts'][number] }   // as it forms
  | { type: 'tile_frame'; runId: RunId; n: number; frame: TileFrame }
  | { type: 'hand_frame'; handId: HandId; frame: HandFrame }
  | { type: 'hand_signal'; handId: HandId; signal: PictureSignal }
  | ({ type: 'hand_terminal' } & TerminalPiece)
  | DocMessage;

/** A server refuses a message with a field it doesn't know. A client ignores an event or a field it doesn't know, so an old one keeps working. */
export type ServerEvent = StoredEvent | LiveEvent;

/** Checked again by the actor, which closes the socket itself at `exp` and when access is taken away. */
export interface ActorToken {
  sub: UserId; ws: WorkspaceId; role: Role;
  actors: string[]; iat: number; exp: number; jti: Id<'token'>;
}
