import type { AgentId, ApprovalId, ConnectionId, Line, Millis, Ref, RequestId, Sha256, TaskId, TurnId, UserId } from './ids.ts';

type __ContractImports = "import type { Line, AgentId, ApprovalId, ConnectionId, Millis, Ref, RequestId, Sha256, TaskId, TurnId, UserId } from './ids.ts';";

/** 'private_no_train' wherever nothing is said: a forgotten label must close the door, not open it. */
export type PrivacyTier = 'public' | 'private_no_train';

/** Set by the block that owns the command. The platform may raise it and never lowers it.
 *  read: looks. draft: makes something only its owner sees. change: changes Wiglaf's own things, and has an undo.
 *  consequential: leaves, costs, deletes for good, or changes someone else's system. Always asks. */
export type Risk = 'read' | 'draft' | 'change' | 'consequential';

// ---------------------------------------------------------------- who may do what
export type Role = 'owner' | 'admin' | 'member' | 'guest';
/** The table of section 5.1. The code reads it from here, and the People page draws it from here. */
export const RIGHTS = {
  use: { owner: 'yes', admin: 'yes', member: 'yes', guest: 'their_channels' },
  connect_own: { owner: 'yes', admin: 'yes', member: 'yes', guest: 'no' },
  approve_own: { owner: 'yes', admin: 'yes', member: 'yes', guest: 'no' },
  add_tools: { owner: 'yes', admin: 'yes', member: 'if_allowed', guest: 'no' },   // workspaces.members_may_add_tools, off at first
  manage: { owner: 'yes', admin: 'yes', member: 'no', guest: 'no' },              // custom addresses (a made app's own web address), limits, people
  read_private_chat: { owner: 'no', admin: 'no', member: 'no', guest: 'no' },     // someone else's. Nobody, ever
  read_log: { owner: 'yes', admin: 'not_private', member: 'own', guest: 'no' },
  billing: { owner: 'yes', admin: 'no', member: 'no', guest: 'no' },              // and company sign-in, and deleting the workspace
} as const satisfies Record<string, Record<Role, 'yes' | 'no' | 'own' | 'not_private' | 'if_allowed' | 'their_channels'>>;
export type Right = keyof typeof RIGHTS;

// ---------------------------------------------------------------- what an act does, in words a person can check
export interface Recipient { address: string; as: 'to' | 'cc' | 'bcc' }
/** What the card shows. Worked out once by the command's effect(), then carried through the gate to the card unchanged. */
export interface ActEffect {
  yesLabel: string;                                        // "Send to 3 people", never "Approve"
  destination: string;                                     // "3 people", "lantern/website", "the web, for anyone"
  /** The account it leaves from. Its connection id must also be in the arguments, so the hash covers it. */
  account?: { connectionId: ConnectionId; label: string };
  recipients: readonly Recipient[];
  files: readonly { name: string; bytes: number; ref: Ref }[];
  subject?: string;
  body?: string;                                           // whole, never shortened
  changes?: readonly { what: string; from?: string; to: string }[];   // "Kaveri Textiles", "Offer sent", "Won"
  unusual?: string;                                        // "Lina wasn't on the earlier emails."
  holdsPrivate?: boolean;                                  // it was made from private things. The card says so
  /** When it stops making sense, which can be sooner than the 7 days a card lasts. "Until noon, when the ₹140 price ends" */
  deadline?: { at: Millis; why: string };
}

// ---------------------------------------------------------------- the gate
/** The command bus works out argsHash with argsHash() of this package. See README.md for the formula. */
export interface PolicyInput {
  tool: string; toolVersion: string; args: unknown; argsHash: Sha256; risk: Risk; effect: ActEffect;
  /** Only words the person typed or said. Never a mail, a page or a tool's answer. */
  personsWords: string;
  /** The strictest thing this turn has read. */
  taint: PrivacyTier;
  /** Web addresses that the person typed, a search found, or a source of this turn held. Any other one can carry private data out. */
  knownAddresses: readonly string[];
}
export type PolicyDecision =
  | { kind: 'allow'; matchedRuleId?: string }
  | { kind: 'ask'; reason: string; recommendation?: string; standingAllowed: boolean }
  | { kind: 'deny'; reason: string; retryWithoutSensitive?: boolean }
  | { kind: 'never'; reason: string };                    // no yes can change it

/** One link of the chain. Returns null to pass the call on to the next one. */
export interface PolicyRule {
  readonly id: string;
  evaluate(input: PolicyInput): Promise<PolicyDecision | null>;
}
/** "Don't ask again", for a read or a draft that an earlier rule made stricter. Never for anything that leaves. */
export interface StandingRule { id: string; tool: string; scope: string; createdBy: UserId; createdAt: Millis }

// ---------------------------------------------------------------- the card
export type ApprovalStatus = 'pending' | 'approved' | 'denied' | 'expired' | 'invalidated';
export type AskedBy =
  | { kind: 'turn'; id: TurnId }
  | { kind: 'person'; id: UserId }                         // they pressed a button whose act needs a yes
  | { kind: 'workflow' | 'api' | 'block' | 'agent'; id: string };   // 'agent': another agent sent an ActRequest

export interface Approval extends ActEffect {
  id: ApprovalId; askedBy: AskedBy; taskId?: TaskId;
  /** Left out when a person, a workflow or the API asked. The yes then starts a turn that runs only this act. */
  turnId?: TurnId;
  title: Line;                                             // "Send this email to 3 people?"
  tool: string; toolVersion: string; args: unknown; argsHash: Sha256;
  recommendation?: string;                                 // one line from the intent check
  standingAllowed: boolean;
  status: ApprovalStatus; expiresAt: Millis;
  replaces?: ApprovalId; replacedBy?: ApprovalId;
  decidedBy?: UserId; decidedAt?: Millis; decidedOn?: 'web' | 'phone' | 'desktop' | 'chat_app';   // "You said yes on your phone"
  /** Read from the turn that the yes started, so the card can say "Sending", "Sent at 9:12 AM" or "Not sure it went out". */
  act?: { turnId: TurnId; state: 'running' | 'done' | 'failed' | 'unclear'; at: Millis };
}

/** One agent asks another, which makes the card in its person's own chat. A channel's agent has no connections, so it asks the agent of the person who
 *  asked there, or of the one they picked. And someone who was sent a thing they can't open asks the one who sent it: the tool is then 'files.share'. */
export interface ActRequest { id: RequestId; from: AgentId; asker: UserId; tool: string; args: unknown; why: string }
/** All that goes back. No address, no content. Someone who asked for access gets nothing back: they see it when they can open it. */
export interface ActReceipt { requestId: RequestId; outcome: 'done' | 'refused' | 'expired' | 'failed' | 'unclear'; line: Line; at: Millis }
