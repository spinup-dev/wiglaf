import type { DayItem, Task, TaskCounts } from '../../../protocol/src/index.ts';
import { DAY, momentOf } from '../clock.ts';
import type { LanternWorld } from '../types.ts';
import { type Answers, found, hasWords, pageOf } from './answers.ts';

const isOpen = (task: Task): boolean => task.status !== 'suggested' && task.status !== 'resolved';
const needsYou = (task: Task): boolean => task.status === 'needs_input';
const countsOf = ({ tasks }: LanternWorld): TaskCounts => ({
  open: tasks.filter(isOpen).length,
  needYou: tasks.filter(needsYou).length,
});
const SHOWN = {
  now: isOpen,
  up_next: (task: Task) => task.status === 'suggested',
  done: (task: Task) => task.status === 'resolved',
} as const;
const isLive = (run: LanternWorld['runs'][number]): boolean => run.endedAt === undefined;
/** As many windows as Today draws. */
const WINDOWS = 4;

const eventItems = ({ calendar, workspace: { at } }: LanternWorld): DayItem[] =>
  calendar.map(({ ref, title, from, until }) => ({
    ref,
    title,
    from,
    until,
    kind: 'event',
    state: until <= at ? 'done' : from <= at ? 'now' : 'next',
  }));

export const workAnswers: Answers = {
  'today.get': (world) => {
    const live = world.runs.filter(isLive);
    const asks = world.tasks.filter(needsYou);
    return {
      brief: world.brief,
      waiting: world.approvals.filter((card) => card.status === 'pending'),
      unclear: asks.filter((task) => task.unclear !== undefined),
      toDecide: asks.filter((task) => task.unclear === undefined && task.approvalId === undefined),
      runs: live.slice(0, WINDOWS),
      moreRuns: Math.max(0, live.length - WINDOWS) + world.moreRuns,
      counts: countsOf(world),
      spentToday: world.usage.today.usd,
      dayCap: world.usage.today.cap,
    };
  },
  'brief.get': ({ brief }, { day }) => (day === undefined || brief?.day === day ? brief : null),
  'approvals.waiting': ({ approvals }) => approvals.filter((card) => card.status === 'pending'),
  'approvals.get': ({ approvals }, { approvalId }) =>
    found(
      approvals.find((card) => card.id === approvalId),
      approvalId,
    ),
  'approvals.past': ({ approvals }, { status, ...ask }) =>
    pageOf(
      approvals.filter((card) => card.status !== 'pending' && (status === undefined || card.status === status)),
      ask,
    ),
  'tasks.list': (world, { show = 'now', ...ask }) => ({
    ...pageOf(world.tasks.filter(SHOWN[show]), ask),
    counts: countsOf(world),
  }),
  'tasks.get': ({ tasks, runs }, { taskId }) => ({
    ...found(
      tasks.find((task) => task.id === taskId),
      taskId,
    ),
    runs: runs.filter((run) => run.taskId === taskId),
  }),
  'helpers.list': ({ helpers, runs }) =>
    helpers.map((helper) => {
      const run = runs.find((one) => one.helperId === helper.id && isLive(one));
      return run ? { ...helper, run } : helper;
    }),
  'helpers.get': ({ helpers, runs, memory }, { helperId }) => ({
    ...found(
      helpers.find((helper) => helper.id === helperId),
      helperId,
    ),
    runs: runs.filter((run) => run.helperId === helperId),
    memory: memory.filter((item) => item.helperId === helperId),
  }),
  'helpers.runs': ({ runs }, { live, taskId }) =>
    runs.filter((run) => (!live || isLive(run)) && (taskId === undefined || run.taskId === taskId)),
  'schedule.day': (world, { from, days }) => {
    const start = momentOf(from);
    return [...eventItems(world), ...world.days]
      .filter((item) => item.from >= start && item.from < start + days * DAY)
      .sort((a, b) => a.from - b.from);
  },
  'computers.list': ({ computers, usage }) => ({
    computers,
    used: { computerMs: usage.computerMs.used, browserMs: usage.browserMs.used },
    limits: {
      computerMs: usage.computerMs.stop ?? usage.computerMs.cap,
      browserMs: usage.browserMs.stop ?? usage.browserMs.cap,
    },
  }),
  'workflows.list': ({ workflows }, ask) => pageOf(workflows, ask),
  'workflows.get': ({ workflows }, { workflowId }) =>
    found(
      workflows.find((flow) => flow.id === workflowId),
      workflowId,
    ),
  'memory.find': ({ memory }, { words, limit }) =>
    memory.filter((item) => hasWords(item.content, words)).slice(0, limit ?? undefined),
  'memory.list': ({ memory }, { scope, helperId, words, ...ask }) =>
    pageOf(
      memory.filter(
        (item) =>
          (scope === undefined || item.scope === scope) &&
          (helperId === undefined || item.helperId === helperId) &&
          hasWords(item.content, words),
      ),
      ask,
    ),
};
