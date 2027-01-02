// People, the invitation, the five helpers and the connections, projected from story.people/helpers/connections.
import type {
  Connection,
  Helper,
  Invitation,
  Member,
  Role,
} from '../../../protocol/src/index.ts';
import { arr, num, obj, section, str } from './story.ts';
import { parseStoryTime } from './time.ts';
import type { Registry } from './registry.ts';

const ROLE: Record<string, Role> = { owner: 'owner', admin: 'admin', member: 'member' };
const TRADE: Record<string, Helper['trade']> = {
  web: 'web',
  code: 'code',
  numbers: 'numbers',
  writing: 'writing',
  people: 'people',
};

const MEMBER_ID: Record<string, string> = {
  'Meera Nair': 'user_meera',
  'Dev Shah': 'user_dev',
  'Lina Roy': 'user_lina',
};

export const memberIdOf = (name: string): string => MEMBER_ID[name] ?? `user_${name.split(' ')[0]?.toLowerCase() ?? 'person'}`;

export const buildPeople = (reg: Registry): Member[] =>
  arr(section('people'))
    .filter((row) => obj(row).state !== 'invited')
    .map((row) => {
      const p = obj(row);
      const name = str(p.name);
      const id = memberIdOf(name);
      const ref = reg.ref('people', 'member', id, { name, email: str(p.email) });
      void ref;
      return {
        id: id as Member['id'],
        name,
        email: str(p.email),
        role: ROLE[str(p.role)] ?? 'member',
      } satisfies Member;
    });

export const buildInvitation = (reg: Registry): Invitation[] => {
  const inv = obj(section('invitation'));
  const id = 'invite_kabir';
  reg.ref('people', 'invitation', id, { email: str(inv.to) });
  return [
    {
      id: id as Invitation['id'],
      email: str(inv.to, 'kabir@lantern.example'),
      role: 'member',
      invitedBy: 'user_meera' as Invitation['invitedBy'],
      expiresAt: parseStoryTime(str(inv.until, '2027-01-11')),
    },
  ];
};

const HELPER_ID: Record<string, string> = {
  Scout: 'helper_scout',
  Fixer: 'helper_fixer',
  Ledger: 'helper_ledger',
  Quill: 'helper_quill',
  Desk: 'helper_desk',
};

export const helperIdOf = (name: string): string => HELPER_ID[name] ?? `helper_${name.toLowerCase()}`;

export const buildHelpers = (reg: Registry): Helper[] =>
  arr(section('helpers')).map((row) => {
    const h = obj(row);
    const name = str(h.name);
    const id = helperIdOf(name);
    reg.ref('helpers', 'helper', id, { name, trade: str(h.trade) });
    return {
      id: id as Helper['id'],
      owner: 'everyone',
      name,
      trade: TRADE[str(h.trade)] ?? 'main',
      job: str(h.job),
      short: str(h.short),
      instructions: str(h.job),
      tools: arr(h.tools).map((t) => str(t)),
      connections: [],
      modelClass: 'frontier',
      capUsd: 2,
      paused: false,
    } satisfies Helper;
  });

const CONNECTION_SEED: { id: string; name: string; provider: string; account: string; status: Connection['status']; at: string }[] = [
  { id: 'conn_gmail', name: 'Gmail', provider: 'gmail', account: 'meera@lantern.example', status: 'active', at: '2026-10-06T09:00:00+05:30' },
  { id: 'conn_calendar', name: 'Google Calendar', provider: 'google_calendar', account: '3 calendars', status: 'active', at: '2026-10-06T09:00:00+05:30' },
  { id: 'conn_drive', name: 'Google Drive', provider: 'google_drive', account: 'Only the March launch folder', status: 'active', at: '2027-01-04T10:00:00+05:30' },
  { id: 'conn_github', name: 'GitHub', provider: 'github', account: 'lantern/website only', status: 'active', at: '2026-12-20T10:00:00+05:30' },
  { id: 'conn_slack', name: 'Slack', provider: 'slack', account: 'Signed out on Monday', status: 'signed_out', at: '2027-01-04T09:00:00+05:30' },
];

export const buildConnections = (reg: Registry): Connection[] =>
  CONNECTION_SEED.map((c) => {
    reg.ref('connections', 'connection', c.id, { name: c.name, status: c.status });
    const since = parseStoryTime(c.at);
    return {
      id: c.id as Connection['id'],
      provider: c.provider,
      name: c.name,
      accountLabel: c.account,
      status: c.status,
      statusSince: since,
      createdAt: since,
      privacy: 'private_no_train',
      allowFree: false,
      visibility: 'workspace',
    } satisfies Connection;
  });

export const peopleCounts = (): { people: number; seats: number; monthUsd: number } => {
  const billing = obj(section('billing'));
  return { people: num(billing.people, 3), seats: num(billing.people, 3), monthUsd: num(billing.each, 20) * num(billing.people, 3) };
};
