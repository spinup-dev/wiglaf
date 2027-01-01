/** The outside world, one small interface each. Code depends on these, and packages/testkit has a fake of every one. */

import type { Result } from './errors.ts';
import type { AgentId, ApprovalId, BaseId, ConnectionId, HandId, HelperId, Language, Millis, Ref, ReservationId, RunId, Sha256, TaskId, TurnId, Usd, UserId, WorkspaceId } from './ids.ts';
import type { PrivacyTier, Recipient, Role } from './policy.ts';

type __ContractImports = "import type { Language, AgentId, ApprovalId, BaseId, ConnectionId, HandId, HelperId, Millis, Ref, ReservationId, RunId, Sha256, TaskId, TurnId, Usd, UserId, WorkspaceId } from './ids.ts'; import type { Result } from './errors.ts'; import type { PrivacyTier, Recipient, Role } from './policy.ts';";

export interface Clock { now(): Millis }
export interface IdSource { next(): string }

/** Keys are '<workspaceId>/<sha256>'. So the same file is stored once for each customer, and one customer's can be deleted whole. */
export interface FileStore {
  put(ws: WorkspaceId, body: Uint8Array): Promise<{ key: string; hash: Sha256 }>;
  get(ws: WorkspaceId, key: string): Promise<Result<Uint8Array>>;
  signedUrl(ws: WorkspaceId, key: string, ttlSeconds: number): Promise<string>;
  delete(ws: WorkspaceId, key: string): Promise<void>;
  deleteAll(ws: WorkspaceId): Promise<{ deleted: number }>;
}

export interface Vault {
  /** Starts a sign-in. `state` is good once, for 10 minutes, for this person. */
  begin(p: { ws: WorkspaceId; userId: UserId; provider: string; serverId?: string; again?: ConnectionId }): Promise<Result<{ url: string; state: string }>>;
  finish(p: { provider: string; state: string; code: string }): Promise<Result<{ id: ConnectionId; accountLabel: string; back: string }>>;
  /** Gets a fresh token with the row locked, closes that transaction, and then runs `use`. The token never leaves the callback. */
  withToken<T>(id: ConnectionId, use: (token: string) => Promise<T>): Promise<Result<{ value: T; tier: PrivacyTier; allowFree: boolean }>>;
  /** Tells the provider too, and removes the row. */
  disconnect(id: ConnectionId): Promise<Result<void>>;
}

export interface Audit {
  append(line: { by: { type: 'person' | 'agent' | 'system'; id: string }; onBehalfOf?: UserId; action: string; target?: string; approvalId?: ApprovalId; detail?: Record<string, unknown> }): Promise<number>;
}

/** What one piece of paid work was for. The same names as the columns of `usage_ledger`. */
export interface SpendFor {
  personId: UserId; agentId: AgentId; helperId?: HelperId; taskId?: TaskId; runId?: RunId; turnId?: TurnId; handId?: HandId;
  kind: 'llm' | 'sandbox_t1' | 'sandbox_t2' | 'sandbox_t3' | 'browser_t1' | 'browser_t2' | 'browser_t3' | 'voice';
  /** Made once for this piece of work, so a retry or a restart can't write it twice. */
  dedupeKey: string;
}
export interface Spent { usd: Usd; units: number; provider: string; model?: string }   // units: tokens, or milliseconds of a machine
/** One hold covers one model call, or at most 10 minutes of a machine. Longer work calls extend() before the 15 minutes of a hold are over. */
export interface Hold { readonly id: ReservationId; settle(spent: Spent): Promise<Result<void>>; extend(): Promise<Result<void>>; free(): Promise<void> }
/** What's counted and not priced, for each person and month. Storage and made apps are for the whole workspace, and have no month. */
export type CountedKind = 'private_messages' | 'computer_ms' | 'browser_ms' | 'storage_bytes' | 'made_apps';
export interface Budget {
  /** Checks the task, the person, the day and the month, in this order. The first one that's full says so:
   *  BUDGET_CAP_REACHED with `cap`, or LIMIT_DAY. A workspace that was stopped gives NOT_ALLOWED_HERE. */
  hold(what: SpendFor, estimateUsd: Usd): Promise<Result<Hold>>;
  /** hold(), then the work, then settle(). Frees the hold if the work throws. */
  within<T>(what: SpendFor, estimateUsd: Usd, work: () => Promise<{ value: T; spent: Spent }>): Promise<Result<T>>;
  /** Takes them at once, or takes nothing and says LIMIT_MESSAGES, LIMIT_SANDBOX, LIMIT_BROWSER, LIMIT_STORAGE or LIMIT_APPS. The plan's limit
   *  and the workspace's own stop both count. A machine takes its next 10 minutes
   *  before it runs them. A negative number gives back what wasn't needed. `left` is null when the plan has no limit. */
  takeUnits(kind: CountedKind, n: number): Promise<Result<{ left: number | null }>>;
  /** Work on the person's or the team's own key. It's written down, and nothing is held or counted. */
  recordOwnUse(what: SpendFor, spent: Spent & { paidBy: 'person' | 'team' }): Promise<void>;
}

export type NoticeReason = 'needs_you' | 'unclear' | 'ready' | 'signed_out' | 'urgent';
export interface Notifier {
  notify(n: { userId: UserId; reason: NoticeReason; ref: Ref; dedupeKey: string }): Promise<void>;
  /** It was dealt with on one device, so it goes away on the others. */
  clear(userId: UserId, dedupeKey: string): Promise<void>;
}

/** Who may see an item follows its agent or its base, so exactly one of them is given. */
export type SeenBy = { agentId: AgentId; baseId?: never } | { baseId: BaseId; agentId?: never };
export interface SearchIndex {
  put(item: { workspaceId: WorkspaceId; ref: Ref; title: string; text?: string; line?: string; blockId: string; type: string; updatedAt: Millis } & SeenBy): Promise<void>;
  remove(ws: WorkspaceId, ref: Ref): Promise<void>;
  find(who: { workspaceId: WorkspaceId; userId: UserId; role: Role }, words: string, page: { limit: number; cursor?: string }): Promise<{ rows: readonly { ref: Ref; title: string; snippet?: string; type: string }[]; cursor?: string }>;
}

/** Speaking into the box: sound in, words out. The sound is thrown away at once. */
export interface SpeechWriter { write(p: { sound: Uint8Array; mime: string; sources: 'private'; hint?: string }): Promise<Result<{ text: string; language: string; seconds: number }>> }
/** Mail that we send ourselves. Never a person's own mail. */
export interface Mailer { send(mail: { to: string; template: 'sign_in' | 'invitation' | 'receipt' | 'limit' | 'export_ready' | 'needs_you'; language: Language; values: Readonly<Record<string, string>>; dedupeKey: string }): Promise<Result<void>> }
/** The payment company. Card numbers never reach us: the person types them on its own page. */
export interface Payments {
  openCheckout(p: { ws: WorkspaceId; plan: 'pro' | 'team'; seats: number; back: string }): Promise<Result<{ url: string }>>;
  openPortal(p: { ws: WorkspaceId; back: string }): Promise<Result<{ url: string }>>;
  overview(externalId: string): Promise<Result<{ card?: { lastFour: string }; receipts: readonly { at: Millis; usd: Usd; url: string }[] }>>;
  setSeats(externalId: string, seats: number): Promise<Result<void>>;
  parse(request: Request): Promise<Result<{ externalId: string; ws: WorkspaceId; status: 'trialing' | 'active' | 'past_due' | 'canceled'; plan: 'pro' | 'team'; seats: number; renewsAt: Millis }>>;
}

// ---------------------------------------------------------------- messaging apps
/** Adapter pattern: one for each messaging app. */
export interface ChannelAdapter {
  readonly provider: 'telegram' | 'whatsapp' | 'slack' | 'discord' | 'email' | 'imessage' | 'voice';
  /** Checks the signature on the untouched body, and that it's less than 5 minutes old. */
  verify(request: Request, secret: string): Promise<boolean>;
  /** Our house bot has one address for all customers. This is what tells them apart: a Slack team, a Discord server, a Telegram chat, a WhatsApp number. */
  externalId(request: Request): Promise<string | null>;
  parse(request: Request): Promise<Result<readonly InboundEvent[]>>;
  render(message: OutboundMessage): { fits: true; payload: unknown } | { fits: false };   // false: too long, or with a file or money in it. Send a link to the card
  send(payload: unknown, credentials: string): Promise<Result<{ externalId: string }>>;
  /** After the yes, the card there loses its buttons. Left out where the app can't change a message. */
  replace?(externalId: string, payload: unknown, credentials: string): Promise<Result<void>>;
}
export interface InboundMessage {
  externalMessageId: string; externalThreadId: string; externalUserId: string;
  text: string; files: { key: string; name: string; type: string }[]; group: boolean; mentioned: boolean;
}
export type InboundEvent =
  | ({ kind: 'message' } & InboundMessage)
  | { kind: 'press'; externalMessageId: string; externalThreadId: string; externalUserId: string; approvalId: ApprovalId; argsHash: Sha256; decision: 'approve' | 'deny' }
  | { kind: 'link'; externalMessageId: string; externalThreadId: string; externalUserId: string; code: string }   // the code from "Talk to Wiglaf from Telegram"
  | { kind: 'signed_out'; externalMessageId: string };                                                           // the bot was removed there
export type OutboundMessage =
  | { kind: 'text'; threadId: string; text: string; files?: readonly { name: string; url: string }[] }
  | { kind: 'approval'; threadId: string; title: string; lines: { label: string; value: string }[]; recipients: readonly Recipient[]; body: string; yesLabel: string; noLabel: string; approvalId: ApprovalId; argsHash: Sha256; cardUrl: string }
  | { kind: 'decided'; threadId: string; title: string; line: string };                                          // "Sent at 9:12 AM"
