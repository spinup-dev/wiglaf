/** An id that has a row in Postgres is a UUIDv7, everywhere, also where an actor's SQLite names it (a hand, a helper, an agent, a base).
 *  An id that lives only inside one actor (a turn, a task, a message) is a ULID. Branded, so a task id can't be passed as a turn id. */
/** The languages of the app. A new one is a line here and a `words/<language>.json` in each package. Nothing else may name a language. */
export const LANGUAGES = ['en', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];
/** A line on a screen. Our own code never writes a sentence: it names an entry of the word files and gives the values, so the same row reads right in
 *  every language, also for a second person. A plain text is what a person or a model wrote, and it stays as it is.
 *  In SQLite it's the same JSON in the column, or the plain text. Draw it with `say()` from packages/i18n. */
export type Line = string | { say: string; with?: Readonly<Record<string, string | number | { at: Millis } | { amount: number; currency: string }>> };
declare const brand: unique symbol;
export type Id<K extends string> = string & { readonly [brand]: K };
export type WorkspaceId = Id<'workspace'>;
export type UserId = Id<'user'>;
/** A person's agent, or a channel's. A channel has one id for everything: its agent, its room, its row in `agents`. */
export type AgentId = Id<'agent'>;
/** One chat inside an agent: the lasting one ('main'), or a temporary one. Not what people call a channel: that's an AgentId. */
export type ChannelId = Id<'channel'>;
export type MessageId = Id<'message'>;
export type HelperId = Id<'helper'>;
export type RunId = Id<'run'>;
export type TurnId = Id<'turn'>;
export type TaskId = Id<'task'>;
export type QuestionId = Id<'question'>;
export type ApprovalId = Id<'approval'>;
/** What one agent asks another. See ActRequest. */
export type RequestId = Id<'request'>;
export type ArtifactId = Id<'artifact'>;
export type CommentId = Id<'comment'>;
export type HandId = Id<'hand'>;
/** A saved disk: "Save a copy", or a repo that's ready to work on. */
export type CopyId = Id<'copy'>;
export type TakeoverId = Id<'takeover'>;
export type BaseId = Id<'base'>;
export type RecordId = Id<'record'>;
export type LiveScreenId = Id<'live_screen'>;
export type HabitId = Id<'habit'>;
export type WatchId = Id<'watch'>;
export type WorkflowId = Id<'workflow'>;
export type WorkflowRunId = Id<'workflow_run'>;
export type MemoryId = Id<'memory'>;
export type SkillId = Id<'skill'>;
export type ConnectionId = Id<'connection'>;
export type DeviceId = Id<'device'>;
export type InvitationId = Id<'invitation'>;
export type ModelKeyId = Id<'model_key'>;
export type ApiKeyId = Id<'api_key'>;
export type ReservationId = Id<'reservation'>;

/** One address for everything a person or a helper can open: item://<block>/<type>/<id>. */
export type Ref = `item://${string}/${string}/${string}`;

/** Milliseconds since 1970, UTC. Turned into the person's time zone only on the screen. */
export type Millis = number;
export type Usd = number;
/** 64 small hex letters. Every hash in these files has this form. */
export type Sha256 = string;

/** Keys of the Rivet actors. The first part is the kind, the second is always the workspace.
 *  `quota` is the one exception: a provider's limit is shared by all customers, and holds nothing of theirs. */
export type ActorKey =
  | readonly ['agent', WorkspaceId, AgentId]
  | readonly ['room', WorkspaceId, AgentId]                  // a shared channel's messages and people. Its agent has the same id
  | readonly ['base', WorkspaceId, BaseId]
  | readonly ['doc', WorkspaceId, ArtifactId]
  | readonly ['hand', WorkspaceId, HandId]
  | readonly ['live', WorkspaceId, RunId]
  | readonly ['appdb', WorkspaceId, ArtifactId]              // never the web name: a name can be used again by someone else
  | readonly ['quota', provider: string];
