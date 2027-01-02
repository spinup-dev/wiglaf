import type { Approval, Millis, Recipient } from '../../../protocol/src/index.ts';
import { argsHash } from '../../../protocol/src/index.ts';
import { DAY, hasCome, isOver, momentOf } from '../clock.ts';
import { CUSTOMERS, GMAIL, taskId, userId } from '../ids.ts';
import { refOf } from '../items.ts';
import type { Story } from '../story.ts';
import { type Owned, own } from '../whose.ts';
import { fileRef } from './files.ts';

type Effect = Pick<Approval, 'yesLabel' | 'destination'> &
  Partial<Pick<Approval, 'account' | 'recipients' | 'subject' | 'body' | 'changes' | 'unusual' | 'deadline'>>;
/** One card: who is asked, from when, and when the yes came. */
type Card = {
  id: string;
  whose: 'Meera' | 'Dev';
  asked: string;
  yes: string;
  on?: Approval['decidedOn'];
  title: string;
  tool: string;
  args: Record<string, unknown>;
  task?: string;
  effect: Effect;
};

const emailCard = (
  story: Story,
  at: { to: readonly string[]; cc: readonly string[]; subject: string; body: string },
) => {
  const recipients: Recipient[] = [
    ...at.to.map((address) => ({ address, as: 'to' as const })),
    ...at.cc.map((address) => ({ address, as: 'cc' as const })),
  ];
  return {
    tool: 'mail.send',
    args: { connectionId: GMAIL, to: at.to, cc: at.cc, bcc: [], subject: at.subject, body: at.body, files: [] },
    effect: {
      account: { connectionId: GMAIL, label: story.approval.from },
      recipients,
      subject: at.subject,
      body: at.body,
      deadline: { at: momentOf(story.approval.expires), why: story.approval.why },
    },
  };
};

const badges = (story: Story): Card => {
  const { approval } = story;
  const email = emailCard(story, approval);
  return {
    ...email,
    id: 'approval_badges',
    whose: 'Meera',
    asked: '09:09',
    yes: '09:12',
    on: 'phone',
    title: approval.title,
    task: 'badges',
    effect: { ...email.effect, yesLabel: approval.yes, destination: '3 people', unusual: approval.unusual },
  };
};

const answerToKiran = (story: Story): Card => {
  const letter = story.mail.find(({ draft }) => draft !== undefined);
  if (!letter?.draft || !letter.email || !letter.draftNote) throw new Error('The story has no answer to Kiran');
  const email = emailCard(story, { to: [letter.email], cc: [], subject: letter.subject, body: letter.draft });
  return {
    ...email,
    id: 'approval_answer_kiran',
    whose: 'Meera',
    asked: '09:31',
    yes: '11:50',
    title: 'Send this answer to Kiran?',
    task: 'badges',
    effect: { ...email.effect, yesLabel: 'Send to Kiran', destination: letter.email, unusual: letter.draftNote },
  };
};

const REPO = 'lantern/website';
const signUpCards: readonly Card[] = [
  {
    id: 'approval_pull_request',
    whose: 'Meera',
    asked: '09:35',
    yes: '09:41',
    title: 'Open a pull request?',
    tool: 'code.open_pull_request',
    args: {
      taskId: taskId('sign-up'),
      commit: 'fix-signup-email',
      title: 'Fix the sign-up form',
      body: 'The form only checked the length. Now it checks the address and tells people what’s wrong.',
      reviewers: [userId('Dev')],
    },
    task: 'sign-up',
    effect: { yesLabel: 'Open it', destination: REPO },
  },
  {
    id: 'approval_put_live',
    whose: 'Dev',
    asked: '11:40',
    yes: '11:45',
    title: 'Put it live?',
    tool: 'apps.publish',
    args: { ref: fileRef('guest-sign-up'), version: 8, for: 'public' },
    task: 'sign-up',
    effect: { yesLabel: 'Put it live', destination: 'the web, for anyone' },
  },
  {
    id: 'approval_go_back',
    whose: 'Dev',
    asked: '17:52',
    yes: '17:52',
    title: 'Put this morning’s version back?',
    tool: 'apps.go_back',
    args: { ref: fileRef('guest-sign-up'), to: 8 },
    effect: { yesLabel: 'Put it back', destination: 'the web, for anyone' },
  },
];

const changeStages = (story: Story): Card => {
  const proposal = Object.entries(story.customerDetail.proposal);
  const changes = proposal.map(([name, [, stage]]) => ({
    ref: refOf('records/row', `customers ${name}`),
    revision: 1,
    values: { stage },
  }));
  return {
    id: 'approval_change_stages',
    whose: 'Meera',
    asked: '10:20',
    yes: '10:20',
    title: 'Change the stage of 2 customers?',
    tool: 'records.change_many',
    args: { baseId: CUSTOMERS, changes, why: 'Both wrote back this morning.' },
    effect: {
      yesLabel: 'Change 2',
      destination: 'Customers',
      changes: proposal.map(([what, [from, to]]) => ({ what, from, to })),
    },
  };
};

const decided = (card: Card): Partial<Approval> => ({
  status: 'approved',
  decidedBy: userId(card.whose),
  decidedAt: momentOf(card.yes),
  decidedOn: card.on ?? 'web',
  act: { turnId: `turn_${card.id}` as NonNullable<Approval['act']>['turnId'], state: 'done', at: momentOf(card.yes) },
});

const makeApproval = (card: Card, at: Millis): Approval => ({
  id: card.id as Approval['id'],
  askedBy: { kind: 'turn', id: `turn_${card.id}_asked` as NonNullable<Approval['turnId']> },
  turnId: `turn_${card.id}_asked` as NonNullable<Approval['turnId']>,
  ...(card.task ? { taskId: taskId(card.task) } : {}),
  title: card.title,
  tool: card.tool,
  toolVersion: '1',
  args: card.args,
  argsHash: argsHash(card.tool, '1', card.args),
  standingAllowed: false,
  status: 'pending',
  // A card lasts 7 days, or until its reason ends.
  expiresAt: card.effect.deadline?.at ?? momentOf(card.asked) + 7 * DAY,
  recipients: [],
  files: [],
  ...card.effect,
  ...(isOver(at, card.yes) ? decided(card) : {}),
});

/** Each card is for the one who is asked. Only those whose words the story has: a yes it only mentions is in the log and not here. */
export const makeApprovals = (story: Story, at: Millis): Owned<Approval>[] =>
  [badges(story), answerToKiran(story), ...signUpCards, changeStages(story)]
    .filter((card) => hasCome(at, card.asked))
    .flatMap((card) => own([card.whose], [makeApproval(card, at)]));
