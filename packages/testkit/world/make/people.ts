import type {
  Connection,
  ConnectionId,
  Helper,
  Invitation,
  Member,
  Millis,
  Trade,
} from '../../../protocol/src/index.ts';
import { TRADES } from '../../../protocol/src/index.ts';
import { momentOf } from '../clock.ts';
import { connectionId, GMAIL, helperId, MARCH_LAUNCH, userId } from '../ids.ts';
import type { Story } from '../story.ts';
import { MEERA, type Owned } from '../whose.ts';

/** Everyone who joined. Kabir was invited and hasn't come yet. */
export const makePeople = (story: Story): Member[] =>
  story.people
    .filter((person) => person.state !== 'invited')
    .map(({ name, email, role }) => {
      const spent = story.spend.byPerson.find(([who]) => who === name);
      return { id: userId(name), name, email, role, ...(spent ? { spentUsd: spent[1], monthCapUsd: spent[2] } : {}) };
    });

export const makeInvitations = ({ invitation }: Story): Invitation[] => [
  {
    id: 'invitation_kabir' as Invitation['id'],
    email: invitation.to,
    role: invitation.role,
    channel: MARCH_LAUNCH,
    invitedBy: userId('Meera'),
    expiresAt: momentOf(invitation.until),
  },
];

const tradeOf = (word: string): Trade => {
  const trade = TRADES.find((known) => known === word);
  if (!trade) throw new Error(`The story has a trade that isn't one of ours: "${word}"`);
  return trade;
};

/** What a helper's tools are connected to. The other tools need no account. */
const ACCOUNT_OF: Readonly<Record<string, ConnectionId>> = {
  GitHub: connectionId('GitHub'),
  Drive: connectionId('Google Drive'),
  'Mail, read only': GMAIL,
  'Google Calendar': connectionId('Google Calendar'),
};

export const makeHelpers = (story: Story): Helper[] =>
  story.helpers.map(({ name, trade, job, short, tools }) => {
    const page = story.helperPage.helper === name ? story.helperPage : undefined;
    const mayUse = page?.mayUse ?? tools;
    return {
      id: helperId(name),
      owner: 'everyone',
      name,
      trade: tradeOf(trade),
      job,
      short,
      instructions: page?.howItWorks ?? job,
      tools: [...mayUse],
      connections: mayUse.flatMap((tool) => ACCOUNT_OF[tool] ?? []),
      modelClass: 'frontier',
      capUsd: story.spend.taskLimit,
      paused: false,
    };
  });

/** The chat goes back to October, and so do the accounts whose day the story doesn't tell. */
const SINCE = '2026-10-01';
const ACCOUNTS: readonly { name: string; provider: string; since?: string; shared?: true }[] = [
  { name: 'Gmail', provider: 'gmail' },
  { name: 'Google Calendar', provider: 'google_calendar' },
  { name: 'Google Drive', provider: 'google_drive', since: '2027-01-04' },
  { name: 'GitHub', provider: 'github', shared: true },
];

const lastUse = (story: Story, at: Millis): Readonly<Record<string, Millis | undefined>> => ({
  Gmail: story.connections.gmail.lastUsed.map(([, time]) => momentOf(time)).find((time) => time <= at),
  'Google Drive': [momentOf(story.connections.drive.readAt)].find((time) => time <= at),
});

export const makeConnections = (story: Story, at: Millis): Owned<Connection>[] => {
  const used = lastUse(story, at);
  const active = ACCOUNTS.map(({ name, provider, since = SINCE, shared }): Connection => {
    const label = story.connections.connected.find(([known]) => known === name)?.[1];
    if (label === undefined) throw new Error(`The story has no connection to ${name}`);
    const lastUsedAt = used[name];
    return {
      id: connectionId(name),
      provider,
      name,
      accountLabel: label,
      status: 'active',
      statusSince: momentOf(since),
      createdAt: momentOf(since),
      ...(lastUsedAt === undefined ? {} : { lastUsedAt }),
      privacy: 'private_no_train',
      allowFree: false,
      visibility: shared ? 'workspace' : 'private',
    };
  });
  return [...active, makeSlack()].map((it) => ({ whose: it.visibility === 'workspace' ? 'team' : MEERA, it }));
};

const makeSlack = (): Connection => ({
  id: connectionId('Slack'),
  provider: 'slack',
  name: 'Slack',
  accountLabel: 'Slack',
  status: 'signed_out',
  statusSince: momentOf('2027-01-04'),
  createdAt: momentOf(SINCE),
  privacy: 'private_no_train',
  allowFree: false,
  visibility: 'workspace',
});
