// The cards that ask for a yes. Each is projected at the clock `at`: a decided or expired card changes
// status after its time, and a card that has not happened yet is absent. The recorded live screens name
// the pending id they draw, so the nine fixture times each keep the right one waiting.
import type { Approval, ApprovalStatus, Millis, Recipient, UserId } from '../../../protocol/src/index.ts';
import type { Registry } from './registry.ts';
import { parseStoryTime, tueAt } from './time.ts';
import { sha256 } from './hash.ts';

type Seed = {
  id: string;
  title: string;
  tool: string;
  yesLabel: string;
  destination: string;
  recipients: Recipient[];
  createdAt: Millis;
  expiresAt: Millis;
  taskId?: string;
  subject?: string;
  body?: string;
  unusual?: string;
  deadlineWhy?: string;
  decidedAt?: Millis;
  args: Record<string, unknown>;
};

const NOON = parseStoryTime('2027-01-05T12:00:00+05:30');

const SEEDS: Seed[] = [
  {
    id: 'approval_badges',
    title: 'Send this email to 3 people?',
    tool: 'mail.send',
    yesLabel: 'Send to 3 people',
    destination: 'kiran@northgate.example',
    recipients: [
      { address: 'kiran@northgate.example', as: 'to' },
      { address: 'dev@lantern.example', as: 'cc' },
      { address: 'lina@lantern.example', as: 'cc' },
    ],
    createdAt: tueAt('09:09'),
    expiresAt: NOON,
    subject: 'Badges for March 14',
    body: 'Hi Kiran, can you print 120 badges for March 14, on the same stock as last time? If you can hold the ₹140 price, I’ll confirm today. Meera',
    unusual: 'Lina wasn’t on the earlier emails.',
    deadlineWhy: 'Until noon, when the ₹140 price ends',
    decidedAt: tueAt('11:50'),
    args: { to: ['kiran@northgate.example'], cc: ['dev@lantern.example', 'lina@lantern.example'], subject: 'Badges for March 14' },
  },
  {
    id: 'approval_signup_live',
    title: 'Put the sign-up fix live?',
    tool: 'code.merge',
    yesLabel: 'Put it live',
    destination: 'lantern/website',
    recipients: [{ address: 'dev@lantern.example', as: 'to' }],
    createdAt: tueAt('09:35'),
    expiresAt: tueAt('18:00'),
    taskId: 't_sign_up',
    decidedAt: tueAt('11:45'),
    args: { repo: 'lantern/website', number: 8, commit: 'fix-signup-email', title: 'Fix broken sign-up emails' },
  },
  {
    id: 'approval_signup_rollback',
    title: 'Put this morning’s version back?',
    tool: 'apps.go_back',
    yesLabel: 'Put it back',
    destination: 'Guest sign-up page',
    recipients: [{ address: 'dev@lantern.example', as: 'to' }],
    createdAt: tueAt('17:52'),
    expiresAt: tueAt('21:00'),
    taskId: 't_sign_up',
    args: { ref: 'item://files/artifact/guest-sign-up-page', to: 8 },
  },
];

const statusAt = (s: Seed, at: Millis): ApprovalStatus => {
  if (s.decidedAt !== undefined && at >= s.decidedAt) return 'approved';
  if (at > s.expiresAt) return 'expired';
  return 'pending';
};

const makeApproval = (s: Seed, at: Millis, reg: Registry): Approval | null => {
  if (s.createdAt > at) return null;
  const status = statusAt(s, at);
  const approval: Approval = {
    id: s.id as Approval['id'],
    askedBy: { kind: 'person', id: (s.id === 'approval_badges' ? 'user_meera' : 'user_dev') as UserId },
    ...(s.taskId ? { taskId: s.taskId as Approval['taskId'] } : {}),
    title: s.title,
    tool: s.tool,
    toolVersion: '1',
    args: s.args,
    argsHash: sha256(s.id),
    standingAllowed: false,
    status,
    expiresAt: s.expiresAt,
    ...(s.decidedAt !== undefined && at >= s.decidedAt
      ? { decidedBy: ('user_dev' as UserId), decidedAt: s.decidedAt, decidedOn: 'web' as const }
      : {}),
    yesLabel: s.yesLabel,
    destination: s.destination,
    recipients: s.recipients,
    files: [],
    ...(s.subject ? { subject: s.subject } : {}),
    ...(s.body ? { body: s.body } : {}),
    ...(s.unusual ? { unusual: s.unusual } : {}),
    ...(s.deadlineWhy ? { deadline: { at: s.expiresAt, why: s.deadlineWhy } } : {}),
  };
  reg.ref('approvals', 'approval', s.id, approval);
  return approval;
};

export const buildApprovals = (at: Millis, reg: Registry): Approval[] =>
  SEEDS.map((s) => makeApproval(s, at, reg)).filter((a): a is Approval => a !== null);
