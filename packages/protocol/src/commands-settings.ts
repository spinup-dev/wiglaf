/** Commands of settings, connections, memory, people, limits, the log, tools, the marketplace, the company and the plan.
 *  The words in quotes are what the buttons say on the screens. */

import { change, consequential, draft, type Nothing, type Page, type PageAsk, read } from './command-spec.ts';
import type { AgentId, ApiKeyId, ConnectionId, DeviceId, HelperId, InvitationId, Language, Line, MemoryId, Millis, ModelKeyId, Ref, SkillId, Usd, UserId, WorkspaceId } from './ids.ts';
import type { PrivacyTier, Right, Role } from './policy.ts';
import type { MemoryItem } from './work.ts';

type __ContractImports = "import type { Language, Line, AgentId, ApiKeyId, ConnectionId, DeviceId, HelperId, InvitationId, MemoryId, Millis, ModelKeyId, Ref, SkillId, Usd, UserId, WorkspaceId } from './ids.ts'; import type { PrivacyTier, Right, Role } from './policy.ts'; import type { MemoryItem } from './work.ts'; import { change, consequential, draft, read, type Nothing, type Page, type PageAsk } from './command-spec.ts';";

/** One person's row of `user_settings`, in one workspace. */
export interface Settings {
  language: Language; timeZone: string; theme: 'system' | 'light' | 'dark';
  brief: { at: string; days: readonly number[] } | null; quiet: { from: string; until: string } | null; checkIns: 'off' | 'twice' | 'two_hours'; dayEnd: { at: string; days: readonly number[] } | null;
  notifyVia: readonly ('web_push' | 'phone' | 'email')[]; notifyReady: 'mine' | 'all' | 'off'; suggestTasks: boolean;
  liveScreens: boolean; sharePlace: boolean | null; pinnedBlocks: readonly string[]; modelSources: readonly ModelSource[]; modelsOff: readonly string[];
  memoryOn: boolean; habitsOn: boolean; helpImprove: boolean;                        // "Pause memory", "Your habits", "Help make Wiglaf better" (a rating and the one answer it's on. Off at first)
}
/** Which are on. 'house': ours, private. 'free': the person's own free pool, for public work only, off at first. 'computer': models on their own computer. */
export type ModelSource = 'house' | 'free' | 'computer';
export interface ModelKey { id: ModelKeyId; provider: string; baseUrl?: string; mine: boolean; shared: boolean; noTrain: boolean; works: boolean; checkedAt?: Millis; createdAt: Millis }
export interface Models { sources: readonly { source: ModelSource; on: boolean; line: Line; shareToday: number; models: readonly { id: string; name: string; on: boolean }[] }[]; keys: readonly ModelKey[]; helpers: readonly { helperId: HelperId; order: readonly ModelSource[] }[] }

export interface Connection {
  id: ConnectionId; provider: string; name: string; accountLabel: string; line?: Line;   // "Only the March launch folder"
  status: 'active' | 'signed_out' | 'off'; statusSince: Millis; lastUsedAt?: Millis; createdAt: Millis;
  privacy: PrivacyTier; allowFree: boolean; visibility: 'private' | 'workspace'; iconUrl?: string;
}
/** What the panel of a connection says: what goes ahead alone, what asks, and which helpers may use it. */
export interface ConnectionDetail extends Connection { alone: readonly Line[]; asks: readonly Line[]; helpers: readonly { id: HelperId | 'main'; may: 'read' | 'ask' }[]; recent: readonly { line: Line; at: Millis }[]; limits: readonly { id: string; label: Line; on: boolean }[] }
export type ChatApp = 'telegram' | 'whatsapp' | 'slack' | 'discord' | 'email' | 'imessage';
export interface CatalogItem {
  id: string; kind: 'skill' | 'plugin' | 'mcp_connector' | 'agent_template' | 'artifact_template'; name: string; line: string; by: string; version: string;
  trust: 'verified' | 'community' | 'unverified'; installed: boolean; iconUrl?: string;
  asksFor?: readonly { id: string; why: string; asks: 'never' | 'always' }[]; connectsTo?: readonly string[];
}

export interface Member { id: UserId; name: string; email: string; role: Role; imageUrl?: string; monthCapUsd?: Usd; spentUsd?: Usd; lastSeenAt?: Millis }
export interface Invitation { id: InvitationId; email: string; role: Exclude<Role, 'owner'>; channel?: AgentId; invitedBy: UserId; expiresAt: Millis }
/** 'session' and 'passkey' come from the sign-in's own tables, the others from `devices`. */
export interface Device { id: DeviceId; kind: 'session' | 'passkey' | 'phone' | 'browser' | 'companion' | 'extension'; name: string; line?: Line; here: boolean; lastSeenAt?: Millis }
/** Amounts a person uses up, and where each one stops. `null`: no limit on this plan. */
export interface UsageMonth {
  month: string; resetsAt: Millis; models: { usd: Usd; cap: Usd; ownKeysUsd: Usd }; today: { usd: Usd; cap: Usd }; taskCap: Usd;
  privateMessages: Used; computerMs: Used; browserMs: Used; storageBytes: Used; madeApps: Used;
  days: readonly { day: string; by: readonly { helperId: HelperId | null; usd: Usd }[] }[];
  people?: readonly { id: UserId; usd: Usd; cap?: Usd }[];                            // only for an owner or an admin
}
/** `cap` is the plan's. `stop` is the lower one that the workspace set itself. */
export interface Used { used: number; cap: number | null; stop?: number }
export interface LogLine { seq: number; at: Millis; what: Line; why?: Line; kind: 'sent' | 'allowed' | 'changed' | 'refused' | 'signed_in'; by: { type: 'person' | 'agent' | 'system'; id: string }; onBehalfOf?: UserId; ref?: Ref; approvalId?: string }
export interface Company {
  domains: readonly { domain: string; verifiedAt?: Millis; dns: { name: string; value: string } }[];
  signIn?: { kind: 'oidc' | 'saml'; issuer: string; required: boolean; certificates: readonly { endsAt: Millis }[] };
  directory?: { lastSyncAt?: Millis; groupRoles: Readonly<Record<string, 'admin' | 'member'>> };
  keep: readonly { channel?: AgentId; of: 'chats' | 'log'; days: number | null }[]; holds: readonly { id: string; name: string; people: readonly UserId[]; since: Millis }[]; leaverChats: 'keep' | 'delete';
  log?: { to: string; lastSeq: number; failingSince?: Millis };
  /** Only what an owner or an admin set. A rule can only take away: the person's own switches stay theirs. */
  rules: { freeModels: boolean; publicApps: boolean; membersMayAddTools: boolean; liveScreens: boolean; connections: readonly string[] | 'all' };
}
export interface Billing { plan: 'free' | 'pro' | 'team' | 'company'; seats: number; seatsUsed: number; renewsAt?: Millis; status: 'none' | 'trialing' | 'active' | 'past_due' | 'canceled'; monthUsd: Usd; card?: { lastFour: string }; receipts: readonly { at: Millis; usd: Usd; url: string }[]; trial?: { plan: 'pro' | 'team' | 'company'; endsAt: Millis } }

export const SHARED = {
  // ---------------------------------------------------------------- settings and models: B07
  'settings.get': read<Nothing, Settings>(),
  'settings.set': change<Partial<Settings>, Settings>('person'),                     // each switch and choice on Settings and Privacy
  'workspace.get': read<Nothing, { name: string; type: 'personal' | 'team'; instructions: string; stoppedAt?: Millis; stopReason?: string }>(),
  'workspace.set': change<{ name?: string; instructions?: string }>('person', 'manage'),
  'models.get': read<Nothing, Models>('person'),
  'models.add_key': change<{ provider: string; key: string; baseUrl?: string; shared: boolean }, ModelKey>('person'),   // "Add a key". The key is never in an answer, a log or an export
  'models.share_key': change<{ id: ModelKeyId; shared: boolean }, ModelKey>('person', 'manage'),
  'models.check_key': change<{ id: ModelKeyId }, ModelKey>('person'),
  'models.remove_key': consequential<{ id: ModelKeyId }>('person'),                   // "Remove"

  // ---------------------------------------------------------------- memory and privacy: B36, K14, E07
  'memory.list': read<{ scope?: MemoryItem['scope']; helperId?: HelperId; words?: string } & PageAsk, Page<MemoryItem>>('person'),
  'memory.save': change<{ topic: string; content: string; isGuess: boolean; helperId?: HelperId }, MemoryItem>(),
  'memory.fix': change<{ id: MemoryId; content: string }, MemoryItem>('person'),
  'memory.confirm': change<{ id: MemoryId }, MemoryItem>('person'),                   // "That's right": a guess becomes a fact
  'memory.forget': change<{ id: MemoryId }>('person'),                                // "Forget". Undo for 30 seconds, then it's gone everywhere
  'memory.forget_all': consequential<Nothing, { forgotten: number }>('person'),       // "Forget everything"
  'privacy.export': draft<Nothing, { jobId: string }>('person'),
  'privacy.jobs': read<Nothing, readonly { id: string; kind: 'export' | 'import' | 'delete_me' | 'delete_workspace'; state: 'waiting' | 'working' | 'done' | 'failed'; url?: string; endsAt?: Millis; partsDone: readonly string[] }[]>('person'),
  'privacy.import': change<{ from: Ref; of: 'chatgpt' | 'claude' | 'gemini' | 'ours' }, { jobId: string }>('person'),
  'privacy.delete_me': consequential<{ newOwners: Readonly<Record<WorkspaceId, UserId>> }, { jobId: string }>('person'),   // needs a new owner for each shared workspace they alone own

  // ---------------------------------------------------------------- devices: B36, K03, D02
  'devices.list': read<Nothing, readonly Device[]>('person'),
  'devices.rename': change<{ id: DeviceId; name: string }>('person'),
  'devices.sign_out': consequential<{ id: DeviceId } | 'all_others'>('person'),       // also removes a passkey, and unpairs a computer in 5 seconds
  'devices.pair': change<{ kind: 'companion' | 'extension' }, { code: string; expiresAt: Millis }>('person'),   // "Connect your own". Both sides show the code
  'devices.set_push': change<{ token: string; kind: 'phone' | 'browser'; name: string }, { id: DeviceId }>('person'),

  // ---------------------------------------------------------------- connections: B06, K08, K15, K27. "Connect" and "Sign in" start at POST .../connections/:provider/start
  'connections.list': read<Nothing, { connected: readonly Connection[]; more: readonly CatalogItem[] }>(),
  'connections.get': read<{ id: ConnectionId }, ConnectionDetail>(),
  'connections.allow_free': change<{ id: ConnectionId; on: boolean }>('person', 'connect_own'),   // "Let free models read it"
  'connections.set_limits': change<{ id: ConnectionId; on: readonly string[] }, ConnectionDetail>('person', 'connect_own'),   // which folder, calendar or repo
  'connections.set_helpers': change<{ id: ConnectionId; helpers: readonly { id: HelperId | 'main'; may: 'read' | 'ask' }[] }>('person', 'connect_own'),   // "Who can use it"
  'connections.add_server': change<{ name: string; url: string }, { id: string; needsSignIn: boolean; tools: readonly string[] }>('person', 'add_tools'),   // "Add from a web address"
  'connections.disconnect': consequential<{ id: ConnectionId }>('person', 'connect_own'),
  'chat_apps.list': read<Nothing, readonly { app: ChatApp; linked: boolean; line?: Line; possible: boolean }[]>('person'),   // possible: false where the country or the plan rules it out
  'chat_apps.link': change<{ app: ChatApp; channel?: AgentId }, { code: string; openUrl: string; expiresAt: Millis }>('person', 'connect_own'),   // one code, 10 minutes
  'chat_apps.unlink': change<{ app: ChatApp }>('person', 'connect_own'),

  // ---------------------------------------------------------------- limits and the log: B09, B10
  'usage.month': read<{ month?: string }, UsageMonth>(),
  'usage.set_caps': change<{ monthUsd?: Usd; dayUsd?: Usd; taskUsd?: Usd; computerMs?: number | null; browserMs?: number | null }>('person', 'manage'),   // "Stop everything at", "Stop for the day at", "Stop a single task at". null: only what the plan says
  'activity.page': read<{ kind?: LogLine['kind']; personId?: UserId; helperId?: HelperId; day?: string; words?: string } & PageAsk, Page<LogLine>>('person', 'read_log'),
  'activity.export': draft<{ from: string; until: string }, { url: string; expiresAt: Millis }>('person', 'read_log'),

  // ---------------------------------------------------------------- people: B26
  'people.list': read<Nothing, { members: readonly Member[]; invitations: readonly Invitation[]; seatPriceUsd?: Usd; membersMayAddTools: boolean }>(),
  'people.invite': consequential<{ email: string; role: Invitation['role']; channel?: AgentId }, Invitation>('person', 'manage'),   // "Invite someone". Says the new price when it needs a seat
  'people.invite_again': consequential<{ id: InvitationId }, Invitation>('person', 'manage'),
  'people.take_back': change<{ id: InvitationId }>('person', 'manage'),
  'people.set_role': consequential<{ id: UserId; role: Role }>('person', 'manage'),
  'people.set_cap': change<{ id: UserId; monthUsd: Usd | null }>('person', 'manage'),
  'people.remove': consequential<{ id: UserId; workGoesTo: UserId }>('person', 'manage'),   // their helpers, schedules and shared files

  // ---------------------------------------------------------------- tools, marketplace, skills: B24, B29, X01, X02, X03
  'blocks.list': read<Nothing, readonly { id: string; name: Line; line: Line; on: boolean; pinned: boolean; path: string }[]>(),   // the Tools page
  'blocks.pin': change<{ id: string; pinned: boolean }>('person'),
  'blocks.set_on': change<{ id: string; on: boolean }>('person', 'add_tools'),       // "Turn on", for the whole workspace
  'blocks.ask_for': change<{ id: string }, { asked: true }>('person'),                // a member asks the owner to turn it on
  'market.find': read<{ words?: string; kind?: CatalogItem['kind'] } & PageAsk, Page<CatalogItem>>('person'),
  'market.look': read<{ id: string; version?: string }, CatalogItem & { readBy: 'person' | 'scanner' | 'nobody'; files: readonly { path: string; text: string }[] }>('person'),   // "Look inside"
  'market.add': consequential<{ id: string; version: string; for: 'me' | 'everyone' }, { needsSignIn: boolean }>('person', 'add_tools'),       // "Add HubSpot"
  'market.update': consequential<{ id: string; version: string }>('person', 'add_tools'),                              // only when the new version asks for more
  'market.remove': consequential<{ id: string }>('person', 'add_tools'),
  'market.report': change<{ id: string; why: string }>('person'),                     // "Report". Our desk reads it
  'market.share_with_team': change<{ id: string }>('person'),
  'market.offer_to_everyone': consequential<{ id: string; version: string }, { scan: 'pending' }>('person'),           // the scanner first, then a person at the desk
  'skills.list': read<Nothing, readonly { id: SkillId; name: string; line: string; from: 'me' | 'team' | 'market'; on: boolean }[]>(),
  'skills.get': read<{ id: SkillId }, { id: SkillId; name: string; line: string; text: string }>(),
  'skills.save': change<{ id?: SkillId; name: string; line: string; text: string }, { id: SkillId }>('person'),
  'skills.set_on': change<{ id: SkillId; on: boolean }>('person'),
  'skills.remove': consequential<{ id: SkillId }>('person'),

  // ---------------------------------------------------------------- company: B34, E01 to E05. Each rule holds through the API too
  'company.get': read<Nothing, Company>('person', 'billing'),
  'company.add_domain': change<{ domain: string }, { dns: { name: string; value: string } }>('person', 'billing'),
  'company.check_domain': change<{ domain: string }, { verified: boolean }>('person', 'billing'),
  'company.set_sign_in': consequential<{ kind: 'oidc' | 'saml'; issuer: string; config: Record<string, unknown>; secret?: string; certificate?: string; required: boolean } | null>('person', 'billing'),
  'company.set_directory': consequential<{ on: boolean; groupRoles: Readonly<Record<string, 'admin' | 'member'>> }, { token?: string }>('person', 'billing'),   // the token is shown once
  'company.sync_directory': change<Nothing, { people: number }>('person', 'billing'),  // "Check now"
  'company.set_keeping': consequential<{ channel?: AgentId; of: 'chats' | 'log'; days: number | null } | { leaverChats: 'keep' | 'delete' }>('person', 'billing'),
  'company.set_hold': consequential<{ name: string; people: readonly UserId[]; on: boolean }>('person', 'billing'),   // "Start a hold". Nothing of these people is deleted while it's on
  'company.set_log_target': consequential<{ url: string; secret: string } | null>('person', 'billing'),
  'company.set_rules': change<Partial<Company['rules']>>('person', 'manage'),         // the switch "Members may add tools" stands on People too
  'company.delete_workspace': consequential<{ name: string }, { jobId: string }>('person', 'billing'),   // they type its name
  'api_keys.list': read<Nothing, readonly { id: ApiKeyId; name: string; scopes: readonly string[]; lastFour: string; expiresAt?: Millis; createdBy: UserId }[]>('person', 'manage'),
  'api_keys.create': consequential<{ name: string; scopes: readonly string[]; days: number | null }, { id: ApiKeyId; key: string }>('person', 'manage'),   // the key is shown once
  'api_keys.revoke': consequential<{ id: ApiKeyId }>('person', 'manage'),

  // ---------------------------------------------------------------- the plan: B35, E06. Never on the phone
  'billing.get': read<Nothing, Billing>('person', 'billing'),
  'billing.choose': read<{ plan: 'pro' | 'team'; seats: number }, { url: string }>('person', 'billing'),   // opens the payment company's own page. Nothing is bought by this
  'billing.manage': read<Nothing, { url: string }>('person', 'billing'),              // card, invoices and cancelling, on that same page

  // ---------------------------------------------------------------- first visit and help: B12, L02, O01
  'welcome.get': read<Nothing, { done: boolean; places: readonly { provider: string; name: string; line: Line; connected: boolean }[] }>('person'),
  'welcome.finish': change<Nothing>('person'),                                        // "Look around first"
  'help.write': consequential<{ text: string; screen: string; traceId?: string }>('person'),   // "Write to us". The trace goes along only if they tick it
} as const satisfies Record<string, { right: Right }>;
