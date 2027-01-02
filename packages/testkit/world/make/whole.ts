// Everything there is at one minute, each thing with whose it is. Nobody sees it like this: whose.ts looks at it as one person.
import type { HelperRun, Member, Millis } from '../../../protocol/src/index.ts';
import { WORKSPACE } from '../ids.ts';
import type { Story } from '../story.ts';
import type { LanternWorld } from '../types.ts';
import { MEERA, type Owned, own } from '../whose.ts';
import { makeApprovals } from './approvals.ts';
import { makeBrief } from './brief.ts';
import { makeChannels, makeChat, makeMessages } from './channels.ts';
import { makeComputers } from './computers.ts';
import { makeFiles } from './files.ts';
import { makeCalendar, makeMail } from './mail.ts';
import { makeActivity, makeMemory } from './memory.ts';
import { asInvited, asNew, makeNewcomer, makeNoUsage, NEW_WORKSPACE, NO_BILLING } from './outside.ts';
import { makeConnections, makeHelpers, makeInvitations, makePeople } from './people.ts';
import { makeBases, makeRecords } from './records.ts';
import { makeRuns } from './runs.ts';
import { makeDays, makeWatches, makeWorkflows } from './schedule.ts';
import { makeDevsTasks, makeTasks } from './tasks.ts';
import { makeBilling, makeUsage, planOf, withoutMoney, withoutPeople } from './usage.ts';

type Lists = Omit<LanternWorld, 'items' | 'phones' | 'moreRuns'>;
type Thing<T> = T extends readonly (infer R)[] ? R : NonNullable<T>;
/** A new list of the world has to come in here, and can't without saying whose each thing is. */
export type Whole = { [L in keyof Lists]: readonly Owned<Thing<Lists[L]>>[] };

const workspaces = (story: Story, at: Millis, as: string | null): Whole['workspace'] => {
  const { name, timeZone, money } = story.workspace;
  const here = { id: WORKSPACE, name, timeZone, money, plan: planOf(story.billing.plan), at, as };
  return [
    { whose: 'team', it: here },
    { whose: 'invited', it: { ...here, plan: NO_BILLING.plan } },
    { whose: 'newcomer', it: { ...here, id: NEW_WORKSPACE, name: as ?? '', plan: NO_BILLING.plan } },
  ];
};

/** What someone spent is for those who manage the limits, and for that person. */
const members = (people: readonly Member[], as: string | null): Owned<Member>[] => [
  ...people.flatMap((person) => {
    const { spentUsd: _, monthCapUsd: __, ...known } = person;
    return [
      { whose: { right: 'manage' as const }, it: person },
      { whose: [person.name.split(' ')[0] ?? ''], it: person },
      { whose: 'team' as const, it: known },
      { whose: 'invited' as const, it: asInvited(person) },
    ];
  }),
  ...own('newcomer', [makeNewcomer(as ?? '')]),
];

const money = (story: Story, at: Millis): Pick<Whole, 'usage' | 'billing'> => {
  const usage = makeUsage(story, at);
  const billing = makeBilling(story);
  const nothing = makeNoUsage(story);
  return {
    usage: [
      { whose: { right: 'manage' }, it: usage },
      { whose: 'team', it: withoutPeople(usage) },
      { whose: 'invited', it: nothing },
      { whose: 'newcomer', it: nothing },
    ],
    billing: [
      { whose: { right: 'billing' }, it: billing },
      { whose: { right: 'manage' }, it: { ...withoutMoney(billing), monthUsd: billing.monthUsd } },
      { whose: 'team', it: withoutMoney(billing) },
      { whose: 'invited', it: NO_BILLING },
      { whose: 'newcomer', it: NO_BILLING },
    ],
  };
};

/** SPEC.md, section 4: chats, tasks, memory and schedules are in each person's own agent. The story tells only Meera's. */
const meeras = (story: Story, at: Millis) => {
  const brief = makeBrief(story, at);
  return {
    mail: own(MEERA, makeMail(story, at)),
    calendar: own(MEERA, makeCalendar(story)),
    chat: own(MEERA, makeChat(story, at)),
    memory: own(MEERA, makeMemory(story, at)),
    activity: own(MEERA, makeActivity(story, at)),
    days: own(MEERA, makeDays(story, at)),
    watches: own(MEERA, makeWatches(story, at)),
    workflows: own(MEERA, makeWorkflows(story)),
    brief: own(MEERA, brief ? [brief] : []),
  };
};

const work = (story: Story, at: Millis): Pick<Whole, 'tasks' | 'runs'> => {
  const tasks = makeTasks(story, at);
  const devs = makeDevsTasks(story, at);
  return {
    tasks: [...own(MEERA, tasks), ...own(['Dev'], devs)],
    runs: [...own(MEERA, makeRuns(story, tasks)), ...own(['Dev'], makeRuns(story, devs))],
  };
};

export const makeWhole = (story: Story, at: Millis, as: string | null): Whole => {
  const helpers = makeHelpers(story);
  const files = makeFiles(story, at);
  const invitations = makeInvitations(story);
  return {
    workspace: workspaces(story, at, as),
    people: members(makePeople(story), as),
    invitations: [...own('team', invitations), ...own('invited', invitations)],
    helpers: [...own('team', helpers), ...own('newcomer', helpers.map(asNew))],
    approvals: makeApprovals(story, at),
    files,
    channels: makeChannels(story, at, helpers, files),
    messages: own(story.channel.people, makeMessages(story, at)),
    computers: makeComputers(story, at),
    connections: makeConnections(story, at),
    bases: makeBases(at),
    records: makeRecords(story, at),
    ...work(story, at),
    ...money(story, at),
    ...meeras(story, at),
  };
};

/** How many helpers work on what this person can't open. */
export const countMore = ({ runs }: Pick<Whole, 'runs'>, shown: readonly HelperRun[]): number => {
  const ids = new Set(shown.map(({ id }) => id));
  return new Set(runs.flatMap(({ it }) => (it.endedAt === undefined && !ids.has(it.id) ? it.id : []))).size;
};
