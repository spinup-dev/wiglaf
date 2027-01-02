import type { HelperRun, Millis, Task, TaskStep } from '../../../protocol/src/index.ts';
import { hasCome, isOver, momentOf } from '../clock.ts';
import { handId, helperId, taskId, userId } from '../ids.ts';
import { refOf } from '../items.ts';
import type { Story, StoryWorking } from '../story.ts';
import { fileRef } from './files.ts';

/** How far a task is at one minute. */
type Phase = Partial<
  Pick<Task, 'status' | 'line' | 'approvalId' | 'waitingOn' | 'reconciliation' | 'unclear' | 'results'>
> & { now?: number };
/** The story's own "now", for a thing whose first minute it doesn't tell. */
const FIRST_SEEN = '09:10';

const makeSteps = (titles: readonly (readonly [string, string])[], now: number): TaskStep[] =>
  titles.map(([title, found], i) => ({
    title,
    ...(found && i < now ? { found } : {}),
    state: i < now - 1 ? 'done' : i === now - 1 ? 'now' : 'open',
  }));

const makeTask = (facts: Pick<Task, 'id' | 'title' | 'status'> & Partial<Task>, since: string): Task => ({
  startedBy: { kind: 'person', id: userId('Meera') },
  steps: [],
  results: [],
  notes: [],
  spentUsd: 0,
  createdAt: momentOf(since),
  updatedAt: momentOf(since),
  ...facts,
});

// ---------------------------------------------------------------- what needs Meera
const visitEmail = (at: Millis): Phase =>
  isOver(at, '09:20')
    ? { status: 'resolved', reconciliation: 'resolved' }
    : {
        status: 'needs_input',
        reconciliation: 'pending',
        unclear: {
          turnId: 'turn_visit_email' as NonNullable<Task['unclear']>['turnId'],
          tool: 'mail.send',
          question: 'Did the visit email to the Glasshouse go out?',
          lookAt: refOf('mail/folder', 'Sent'),
        },
      };

/** The first email gets its yes at 9:12. Kiran answers at 9:31, and the answer to him at 11:50 orders the badges. */
const badges = (at: Millis): Phase => {
  if (isOver(at, '11:50')) return { status: 'resolved' };
  if (hasCome(at, '09:31'))
    return { status: 'needs_input', line: 'Your answer to Kiran', approvalId: 'approval_answer_kiran' as ApprovalOf };
  if (isOver(at, '09:12')) {
    return {
      status: 'working',
      line: 'Waiting for Kiran',
      waitingOn: { who: 'Northgate Print', since: momentOf('09:12') },
    };
  }
  return { status: 'needs_input', approvalId: 'approval_badges' as ApprovalOf };
};
type ApprovalOf = NonNullable<Task['approvalId']>;

const NEEDS_YOU: Readonly<Record<string, { since: string; phase: (at: Millis) => Phase }>> = {
  'visit-email': { since: FIRST_SEEN, phase: visitEmail },
  badges: { since: '09:08', phase: badges },
  venue: {
    since: '2027-01-04T16:12',
    phase: () => ({ status: 'needs_input', results: [fileRef('venue-comparison')] }),
  },
};

const needsYou = (story: Story, at: Millis): Task[] =>
  story.tasks.needsYou.map(({ id, title, line }) => {
    const known = NEEDS_YOU[id];
    if (!known) throw new Error(`The story has a task nobody here knows: "${id}"`);
    return makeTask({ id: taskId(id), title, line, status: 'needs_input', ...known.phase(at) }, known.since);
  });

// ---------------------------------------------------------------- what the helpers do
/** The one task whose whole day the story tells: 9:35 the checks are done, 9:41 Dev may look, 11:40 he's asked, 11:45 it's live. */
const signUp = (at: Millis): Phase => {
  if (isOver(at, '11:45')) return { status: 'resolved', now: 6 };
  if (hasCome(at, '11:40')) return { status: 'needs_input', now: 6, approvalId: 'approval_put_live' as ApprovalOf };
  if (isOver(at, '09:41')) return { now: 6, waitingOn: { who: 'Dev Shah', since: momentOf('09:41') } };
  if (hasCome(at, '09:35')) return { status: 'needs_input', now: 5, approvalId: 'approval_pull_request' as ApprovalOf };
  if (hasCome(at, '09:04')) return { now: 4 };
  return { now: hasCome(at, '08:44') ? 3 : 1 };
};

const phaseOf = (work: StoryWorking, at: Millis): Phase => {
  const phase = work.id === 'sign-up' ? signUp(at) : {};
  const said = work.states?.findLast(([time]) => hasCome(at, time))?.[1];
  return {
    status: 'working',
    now: work.now,
    line: hasCome(at, FIRST_SEEN) ? work.line : (said ?? work.line),
    ...phase,
  };
};

/** Except for the sign-up form, the story knows one state of each: that of 9:10. */
const working = (story: Story, at: Millis): Task[] =>
  story.tasks.working.map((work) => {
    const { now = work.now, ...phase } = phaseOf(work, at);
    const { note } = work;
    const notes =
      note && hasCome(at, note.at) ? [{ by: helperId(work.helper), at: momentOf(note.at), text: note.text }] : [];
    return makeTask(
      {
        id: taskId(work.id),
        title: work.title,
        status: 'working',
        helperId: helperId(work.helper),
        steps: makeSteps(work.steps ?? [], now),
        notes,
        spentUsd: work.spent,
        capUsd: work.cap,
        ...(work.every ? { repeats: { watchId: 'watch_weekly_sales_page' as WatchOf, words: work.every } } : {}),
        ...phase,
      },
      work.started,
    );
  });
type WatchOf = NonNullable<Task['repeats']>['watchId'];

/** Ledger fills the budget until 8:20. It's the sheet of the page Sheet, and it isn't one of the nine open tasks at 9:10. */
const BUDGET_FROM = '08:14';
const BUDGET_UNTIL = '08:20';
const budget = (story: Story, at: Millis): Task => {
  const { helper, now, steps, spent } = story.budget.run;
  const done = isOver(at, BUDGET_UNTIL);
  return makeTask(
    {
      id: taskId('budget'),
      title: story.budget.file.title,
      status: done ? 'resolved' : 'working',
      helperId: helperId(helper),
      steps: makeSteps(steps, done ? steps.length + 1 : now),
      results: done ? [fileRef('march-launch-budget')] : [],
      spentUsd: spent,
      capUsd: story.spend.taskLimit,
    },
    BUDGET_FROM,
  );
};

const ready = (story: Story, at: Millis): Task[] =>
  story.tasks.ready.map(({ id, title, helper, line, finished }) =>
    makeTask(
      {
        id: taskId(id),
        title,
        line,
        status: isOver(at, '15:10') ? 'resolved' : 'ready_for_review',
        helperId: helperId(helper),
        results: [fileRef('contract-kaveri')],
        spentUsd: story.spend.parts[title] ?? 0,
        capUsd: story.spend.taskLimit,
      },
      finished,
    ),
  );

const waiting = (story: Story): Task[] =>
  story.tasks.waiting.map(({ id, title, line, since }) =>
    makeTask(
      {
        id: taskId(id),
        title,
        line,
        status: 'working',
        waitingOn: { who: 'LightHouse Audio', since: momentOf(since) },
      },
      since,
    ),
  );

// ---------------------------------------------------------------- what could come next
const FOUND_IN: Readonly<Record<string, Task['results'][number]>> = {
  'Ask LightHouse Audio again': refOf('tasks/task', 'task_sound'),
  'Remind Sahyadri Tours': refOf('records/row', 'invoices Sahyadri Tours'),
  'Get ready for the venue visit': refOf('calendar/event', 'Venue visit'),
};
const suggested = (story: Story): Task[] =>
  story.tasks.upNext.suggested.map(({ title, why, because, would = [] }) => {
    const from = FOUND_IN[title];
    if (!from) throw new Error(`The story has an idea nobody here knows: "${title}"`);
    const suggestion = { why, ...(because ? { because } : {}), from, would };
    return makeTask(
      { id: taskId(title), title, status: 'suggested', startedBy: { kind: 'agent' }, suggestion },
      FIRST_SEEN,
    );
  });

const DUE: Readonly<Record<string, string>> = { Noon: '12:00', Friday: '2027-01-08' };
/** "Yours to do". The contract counts every task that isn't suggested or resolved as open, and the story's nine are without
 *  these three, so they're suggested ones without a suggestion. */
const yours = (story: Story, at: Millis): Task[] =>
  story.tasks.upNext.yours.map(([title, due]) => {
    const dueAt = DUE[due];
    const called = title === 'Call the caterer' && isOver(at, '12:00');
    return makeTask(
      {
        id: taskId(title),
        title,
        status: called ? 'resolved' : 'suggested',
        ...(dueAt ? { dueAt: momentOf(dueAt) } : {}),
      },
      FIRST_SEEN,
    );
  });

export const makeTasks = (story: Story, at: Millis): Task[] =>
  [
    ...needsYou(story, at),
    ...working(story, at),
    ...ready(story, at),
    ...waiting(story),
    ...suggested(story),
    ...yours(story, at),
    budget(story, at),
  ].filter((task) => task.createdAt <= at);

// ---------------------------------------------------------------- the live windows
const VIEW: Readonly<Record<string, HelperRun['viewKind']>> = {
  'weekly-sales': 'chart',
  photographers: 'browser',
  'sign-up': 'code',
  'venue-comparison': 'doc',
};
const HAND: Readonly<Record<string, string>> = { photographers: 'scout', 'sign-up': 'fixer' };

const runOf = (task: Task, work: StoryWorking): HelperRun => {
  const hand = HAND[work.id];
  const done = task.status === 'resolved';
  return {
    id: `run_${work.id.replaceAll('-', '_')}` as HelperRun['id'],
    helperId: helperId(work.helper),
    taskId: task.id,
    state: done ? 'done' : task.status === 'needs_input' ? 'needs_you' : 'working',
    line: task.line ?? work.line,
    stepsDone: work.steps ? task.steps.filter((step) => step.state === 'done').length : work.now - 1,
    stepsTotal: work.of,
    viewKind: VIEW[work.id] ?? 'steps',
    ...(hand ? { handId: handId(hand) } : {}),
    spentUsd: work.spent,
    capUsd: work.cap,
    startedAt: momentOf(work.started),
    ...(done ? { endedAt: momentOf('11:45') } : {}),
  };
};

const budgetRun = (story: Story, task: Task): HelperRun => ({
  id: 'run_budget' as HelperRun['id'],
  helperId: helperId(story.budget.run.helper),
  taskId: task.id,
  state: task.status === 'resolved' ? 'done' : 'working',
  line: task.steps.find((step) => step.state === 'now')?.title ?? task.title,
  stepsDone: task.steps.filter((step) => step.state === 'done').length,
  stepsTotal: story.budget.run.of,
  viewKind: 'sheet',
  viewRef: fileRef('march-launch-budget'),
  spentUsd: task.spentUsd,
  capUsd: story.spend.taskLimit,
  startedAt: momentOf(BUDGET_FROM),
  ...(task.status === 'resolved' ? { endedAt: momentOf(BUDGET_UNTIL) } : {}),
});

export const makeRuns = (story: Story, tasks: readonly Task[]): HelperRun[] => {
  const find = (id: string): Task | undefined => tasks.find((task) => task.id === taskId(id));
  const runs = story.tasks.working.flatMap((work) => {
    const task = find(work.id);
    return task ? runOf(task, work) : [];
  });
  const filling = find('budget');
  return filling ? [...runs, budgetRun(story, filling)] : runs;
};
