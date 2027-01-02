// The live windows: what each helper does for a task.
import type { HelperRun, Task } from '../../../protocol/src/index.ts';
import { momentOf } from '../clock.ts';
import { handId, helperId, taskId } from '../ids.ts';
import type { Story, StoryWorking } from '../story.ts';
import { fileRef } from './files.ts';
import { BUDGET_FROM, BUDGET_UNTIL } from './tasks.ts';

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
