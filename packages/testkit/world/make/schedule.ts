import type { DayItem, Millis, Watch, Workflow, WorkflowStep } from '../../../protocol/src/index.ts';
import { DAY, dateOf, dayOf, HOUR, momentOf, weekdayOf } from '../clock.ts';
import { CUSTOMERS, helperId, userId } from '../ids.ts';
import { refOf } from '../items.ts';
import type { Story } from '../story.ts';

const WEEKDAYS = [1, 2, 3, 4, 5];
/** When something runs: each hour, or at one time on some days. */
type Rhythm = 'hourly' | { time: string; days: readonly number[] };

/** Every start within eight days of `at`, in order. So there's always one before and one after. */
const startsNear = (rhythm: Rhythm, at: Millis): Millis[] => {
  if (rhythm === 'hourly') {
    const first = momentOf(dateOf(at));
    return Array.from({ length: 48 }, (_, i) => first + (i - 12) * HOUR);
  }
  return Array.from({ length: 17 }, (_, i) => at + (i - 8) * DAY)
    .filter((day) => rhythm.days.includes(weekdayOf(day)))
    .map((day) => momentOf(`${dateOf(day)}T${rhythm.time}`));
};
const lastAndNext = (rhythm: Rhythm, at: Millis): Pick<Watch, 'lastRunAt' | 'nextRunAt'> => {
  const starts = startsNear(rhythm, at);
  const last = starts.findLast((start) => start <= at);
  const next = starts.find((start) => start > at);
  return { ...(last === undefined ? {} : { lastRunAt: last }), ...(next === undefined ? {} : { nextRunAt: next }) };
};

type Runs = Pick<Watch, 'kind' | 'cron' | 'instruction' | 'config'> & {
  helper: string;
  rhythm: Rhythm;
  watches?: true;
};
/** The fourth thing that runs by itself, the unpaid invoices, is a workflow. */
const RUNS: Readonly<Record<string, Runs>> = {
  'Morning brief': {
    kind: 'morning_brief',
    helper: 'Quill',
    cron: '30 7 * * 1-5',
    rhythm: { time: '07:30', days: WEEKDAYS },
    instruction: 'Write my morning brief',
    config: {},
  },
  'Watch hotel prices': {
    kind: 'web_page',
    helper: 'Scout',
    cron: '0 * * * *',
    rhythm: 'hourly',
    instruction: 'Watch hotel prices',
    config: {},
    watches: true,
  },
  'Weekly sales page': {
    kind: 'time',
    helper: 'Ledger',
    cron: '0 8 * * 2',
    rhythm: { time: '08:00', days: [2] },
    instruction: 'Make the weekly sales page',
    config: {},
  },
};

const watchId = (title: string): Watch['id'] => `watch_${title.toLowerCase().replaceAll(' ', '_')}` as Watch['id'];

export const makeWatches = (story: Story, at: Millis): Watch[] =>
  story.runsByItself.flatMap(([title, words]) => {
    const known = RUNS[title];
    if (!known) return [];
    const { helper, rhythm, watches, ...facts } = known;
    const under = story.watches.find(({ name }) => name === title)?.under;
    return {
      id: watchId(title),
      title,
      personId: userId('Meera'),
      helperId: helperId(helper),
      timeZone: story.workspace.timeZone,
      words,
      ...facts,
      ...(watches && under !== undefined ? { condition: { of: 'price', is: 'under' as const, value: under } } : {}),
      // Only the web page is looked at by code alone. The other two each ask a model for one piece of work.
      dailyModelCalls: watches ? 0 : 1,
      enabled: true,
      ...lastAndNext(rhythm, at),
    };
  });

type Unlinked = WorkflowStep extends infer S ? (S extends WorkflowStep ? Omit<S, 'then'> : never) : never;
type Linked = Pick<WorkflowStep, 'then'>;
const NEXT: Readonly<Record<string, string | null>> = {
  late: 'split',
  split: 'firm',
  kind: 'ask',
  firm: 'ask',
  ask: null,
};
/** The next step's name stands apart: an object that is written with a `then` of its own looks like a promise to the linter. */
const linked = (steps: readonly Unlinked[]): WorkflowStep[] =>
  steps.map((step) => ({ ...step, ...(Object.fromEntries([['then', NEXT[step.id] ?? null]]) as Linked) }));

/** "Look for late invoices", then a kind reminder or a firm one, then one card for all of them. */
const invoiceSteps = (story: Story, firm: string): Unlinked[] => {
  const titles = story.workflows[0]?.steps.slice(1) ?? [];
  const [look, split, kind, strict, ask] = titles.map(([title, line]) => ({ title, line }));
  if (!look || !split || !kind || !strict || !ask) throw new Error('The story’s workflow has fewer steps than drawn');
  const writes = { kind: 'helper', helperId: helperId('Desk'), forEach: { from: '/late/rows' } } as const;
  const invoices = refOf('records/table', 'Invoices');
  const args = {
    baseId: CUSTOMERS,
    table: 'invoices',
    query: { where: [{ field: 'daysLate', is: 'more', value: 14 }] },
  };
  const dev = story.people.find(({ name }) => name === 'Dev Shah');
  return [
    { ...look, id: 'late', kind: 'command', command: 'records.find', args },
    {
      ...split,
      id: 'split',
      kind: 'split',
      test: { of: { from: '/late/rows/values/daysLate' }, is: 'more', value: 30 },
      otherwise: 'kind',
    },
    { ...kind, ...writes, id: 'kind', instruction: kind.title, uses: [invoices] },
    { ...strict, ...writes, id: 'firm', instruction: strict.title, howItSounds: firm, uses: [invoices] },
    {
      ...ask,
      id: 'ask',
      kind: 'ask',
      act: { command: 'mail.send', args: { from: '/kind' } },
      together: true,
      ...(dev ? { copies: [{ address: dev.email, as: 'cc' as const }] } : {}),
    },
  ];
};

export const makeWorkflows = (story: Story): Workflow[] =>
  story.workflows.map(({ name, when, ran, runs, firm }) => {
    const [day = '2027-01-01', ...rest] = runs[0] ?? [];
    const last = momentOf(`${day}T${rest.at(-1) ?? '14:00'}`);
    return {
      id: 'workflow_unpaid_invoices' as Workflow['id'],
      title: name,
      version: 1,
      owner: userId('Meera'),
      trigger: { kind: 'time', cron: '0 14 * * 5', timeZone: story.workspace.timeZone, words: when },
      first: 'late',
      steps: linked(invoiceSteps(story, firm.how)),
      enabled: true,
      capUsd: story.spend.taskLimit,
      timesRun: ran,
      lastRunAt: last,
      updatedAt: last,
    };
  });

/** Dev says yes to an update of the website, and Meera sees each reminder first. */
const ASKS_FIRST = new Set(['Update the website', 'Unpaid invoices']);

/** What helpers do by themselves this week. An hourly thing is drawn once, on today: see the rules of the story. */
export const makeDays = (story: Story, at: Millis): DayItem[] => {
  const helpers = new Set(story.helpers.map(({ name }) => name));
  return Object.entries(story.week).flatMap(([column, rows]) =>
    rows
      .filter(([, , , who]) => helpers.has(who))
      .map(([from, until, title, who]) => {
        const day = dayOf(column);
        const start = momentOf(`${day}T${from}`);
        const end = momentOf(`${day}T${until}`);
        const waits = ASKS_FIRST.has(title) ? 'asks_first' : 'next';
        return {
          ref: refOf('schedule/run', `${day} ${title}`),
          title,
          from: start,
          until: end,
          kind: 'run' as const,
          helperId: helperId(who),
          state: end <= at ? ('done' as const) : start <= at ? ('now' as const) : (waits as 'asks_first' | 'next'),
        };
      }),
  );
};
