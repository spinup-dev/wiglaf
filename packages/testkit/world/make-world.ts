import { momentOf } from './clock.ts';
import { WORKSPACE } from './ids.ts';
import { byRef } from './items.ts';
import { makeApprovals } from './make/approvals.ts';
import { makeBrief } from './make/brief.ts';
import { makeChannels, makeChat, makeMessages } from './make/channels.ts';
import { makeComputers } from './make/computers.ts';
import { makeFiles } from './make/files.ts';
import { makeCards, makePhones } from './make/items.ts';
import { makeCalendar, makeMail } from './make/mail.ts';
import { makeActivity, makeMemory } from './make/memory.ts';
import { makeConnections, makeHelpers, makeInvitations, makePeople } from './make/people.ts';
import { makeBases, makeRecords } from './make/records.ts';
import { makeDays, makeWatches, makeWorkflows } from './make/schedule.ts';
import { makeRuns, makeTasks } from './make/tasks.ts';
import { makeBilling, makeUsage, planOf } from './make/usage.ts';
import { loadStory, type Story } from './story.ts';
import type { LanternWorld, WorldOptions } from './types.ts';

type Lists = Omit<LanternWorld, 'items' | 'phones'>;
type Own = Pick<Lists, 'mail' | 'calendar' | 'chat' | 'memory' | 'activity' | 'watches' | 'workflows' | 'brief'>;

const NOTHING: Own = {
  mail: [],
  calendar: [],
  chat: [],
  memory: [],
  activity: [],
  watches: [],
  workflows: [],
  brief: null,
};
/** What nobody else may read. The story tells it only of Meera, so for anyone else it's empty. */
const makeOwn = (story: Story, at: number, as: string | null): Own =>
  as === 'Meera'
    ? {
        mail: makeMail(story, at),
        calendar: makeCalendar(story),
        chat: makeChat(story, at),
        memory: makeMemory(story, at),
        activity: makeActivity(story, at),
        watches: makeWatches(story, at),
        workflows: makeWorkflows(story),
        brief: makeBrief(story, at),
      }
    : NOTHING;

/** 'Dev Shah' and 'Dev' are the same person. Anyone the story doesn't know, such as "a new person", stays as written. */
const nameOf = (story: Story, as: string | null): string | null =>
  story.people.find(({ name }) => name === as)?.name.split(' ')[0] ?? as;

const makeLists = (story: Story, at: number, as: string | null): Lists => {
  const helpers = makeHelpers(story);
  const files = makeFiles(story, at).map(({ file }) => file);
  // A task without a helper is Meera's own: a letter of hers, a venue to pick, a call to make.
  const tasks = makeTasks(story, at).filter((task) => as === 'Meera' || task.helperId !== undefined);
  const { id, name, timeZone, money } = { id: WORKSPACE, ...story.workspace };
  return {
    workspace: { id, name, timeZone, money, plan: planOf(story.billing.plan), at, as },
    people: makePeople(story),
    invitations: makeInvitations(story),
    helpers,
    tasks,
    runs: makeRuns(story, tasks),
    approvals: makeApprovals(story, at, as ?? ''),
    days: makeDays(story, at),
    files,
    channels: makeChannels(story, at, helpers, files),
    messages: makeMessages(story, at),
    computers: makeComputers(story, at),
    connections: makeConnections(story, at).filter((own) => as === 'Meera' || own.visibility === 'workspace'),
    usage: makeUsage(story, at),
    billing: makeBilling(story),
    bases: makeBases(at),
    records: makeRecords(story, at),
    ...makeOwn(story, at, as),
  };
};

/** Lantern Events as it was at one minute, for one person. The same options give the same bytes each time. */
export const makeLanternWorld = ({ at, as = 'Meera' }: WorldOptions = {}): LanternWorld => {
  const story = loadStory();
  const time = at ?? momentOf(story.workspace.now);
  const lists = makeLists(story, time, nameOf(story, as));
  const files = makeFiles(story, time).map(({ key, file: { title, madeBy } }) => ({ key, title, madeBy }));
  const items = byRef(makeCards(story, lists, files));
  // A copy, so that nobody who changes a world changes the story that the next one is made from.
  return structuredClone({ ...lists, items, phones: makePhones() });
};
