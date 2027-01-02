// The nine open tasks, three suggestions and the four working runs, from story.tasks.
import type { HelperId, HelperRun, Task, TaskStatus, TaskStep, UserId } from '../../../protocol/src/index.ts';
import type { Registry } from './registry.ts';
import { tueAt } from './time.ts';
import { helperIdOf } from './build-people.ts';

type Seed = {
  id: string;
  title: string;
  status: TaskStatus;
  helper?: string;
  line?: string;
  spent?: number;
  steps?: readonly (readonly [string, string?])[];
  note?: readonly [at: string, text: string];
  approvalId?: string;
  waiting?: { who: string; since: string };
  suggestion?: { why: string; because?: string; from: string; would: readonly string[] };
};

const STEP_STATE: TaskStep['state'][] = ['done', 'done', 'now', 'open', 'open'];

const makeSteps = (steps: Seed['steps']): TaskStep[] =>
  (steps ?? []).map(([title, found], i) => ({
    title,
    ...(found ? { found } : {}),
    state: STEP_STATE[Math.min(i, STEP_STATE.length - 1)] ?? 'open',
  }));

const makeTask = (s: Seed, reg: Registry): Task => {
  const created = s.status === 'suggested' ? tueAt('09:05') : tueAt('08:00');
  const task: Task = {
    id: s.id as Task['id'],
    title: s.title,
    status: s.status,
    ...(s.helper ? { helperId: helperIdOf(s.helper) as Task['helperId'] } : {}),
    startedBy: { kind: 'person' as const, id: 'user_meera' as UserId },
    ...(s.line ? { line: s.line } : {}),
    ...(s.waiting ? { waitingOn: { who: s.waiting.who, since: Date.parse(s.waiting.since) } } : {}),
    ...(s.approvalId ? { approvalId: s.approvalId as Task['approvalId'] } : {}),
    ...(s.suggestion
      ? {
          suggestion: {
            why: s.suggestion.why,
            ...(s.suggestion.because ? { because: s.suggestion.because } : {}),
            from: reg.ref('mail', 'thread', s.suggestion.from),
            would: [...s.suggestion.would],
          },
        }
      : {}),
    steps: makeSteps(s.steps),
    results: [],
    notes: s.note
      ? [{ by: helperIdOf('Ledger') as HelperId, at: tueAt(s.note[0]), text: s.note[1] }]
      : [],
    spentUsd: s.spent ?? 0,
    capUsd: 2,
    createdAt: created,
    updatedAt: created,
  };
  reg.ref('tasks', 'task', s.id, task);
  return task;
};

const SEEDS: Seed[] = [
  { id: 't_visit_email', title: 'Did the visit email to the Glasshouse go out?', status: 'needs_input', line: 'It stopped halfway. I won’t try again until you say.' },
  { id: 't_badges', title: 'Send the badge order', status: 'needs_input', line: 'Email to 3 people, until noon', approvalId: 'approval_badges' },
  { id: 't_venue', title: 'Pick the March 14 venue', status: 'needs_input', line: '3 quotes, held until Friday' },
  { id: 't_weekly_sales', title: 'Weekly sales page', status: 'working', helper: 'Ledger', line: 'Drawing the charts', spent: 0.42, note: ['08:31', 'Two orders have no date. I’ve left them out and listed them under the chart.'], steps: [['Read the sales sheet', '1,240 rows, nothing missing'], ['Work out the weekly totals', 'Last week’s total matches its report'], ['Draw the charts', 'Revenue is done, orders are next'], ['Check it against the sheet', '']] },
  { id: 't_photographers', title: 'Find 5 photographers in Pune', status: 'working', helper: 'Scout', line: 'Reading portfolio 4 of 9', spent: 0.31, steps: [['Find people who do launches', '23 names, 9 with prices'], ['Read their portfolios', '4 of 9 done'], ['Ask about March 14', ''], ['Compare their prices', ''], ['Pick five', '']] },
  { id: 't_sign_up', title: 'Fix the sign-up form', status: 'working', helper: 'Fixer', line: 'Running checks', spent: 0.52, steps: [['Find the cause', 'signup.ts, line 24'], ['Fix it and add a hint', ''], ['Add 3 checks for it', ''], ['Run every check', '42 of 42 pass'], ['Open a pull request', '']] },
  { id: 't_venue_comparison', title: 'Venue comparison', status: 'working', helper: 'Quill', line: 'Writing the last part', spent: 0.18, steps: [['Read the three quotes', ''], ['Compare seats and costs', ''], ['Note the open questions', ''], ['Write the recommendation', '']] },
  { id: 't_kaveri_contract', title: 'Contract for Kaveri Textiles', status: 'ready_for_review', helper: 'Quill', line: 'Finished 8:52 AM' },
  { id: 't_sound', title: 'Price for sound and lights', status: 'working', helper: 'Ledger', line: 'Asked LightHouse Audio on Wednesday', waiting: { who: 'LightHouse Audio', since: '2026-12-30' } },
  { id: 't_ask_lighthouse', title: 'Ask LightHouse Audio again', status: 'suggested', suggestion: { why: 'You asked for a price on Wednesday, and nobody answered', because: 'Sound and lights is the last big price that’s missing, and it has to be ordered by Sunday.', from: 'mail_lighthouse', would: ['Write a short email in your voice', 'Show it to you, and send it after your yes', 'Put the price into the March launch budget when it comes'] } },
  { id: 't_remind_sahyadri', title: 'Remind Sahyadri Tours', status: 'suggested', suggestion: { why: 'Their invoice for ₹1,20,000 is 23 days late', from: 'invoice_sahyadri', would: ['Write a polite reminder', 'Ask before sending'] } },
  { id: 't_venue_prep', title: 'Get ready for the venue visit', status: 'suggested', suggestion: { why: 'Friday at 11 AM. The quote leaves 3 questions open', from: 'event_venue_visit', would: ['List the three questions', 'Open the venue comparison'] } },
];

export const buildTasks = (reg: Registry): Task[] => SEEDS.map((s) => makeTask(s, reg));

const RUN_VIEW: Record<string, HelperRun['viewKind']> = {
  helper_ledger: 'chart',
  helper_scout: 'browser',
  helper_fixer: 'code',
  helper_quill: 'doc',
};

export const buildRuns = (tasks: readonly Task[], reg: Registry): HelperRun[] =>
  tasks
    .filter((t) => t.status === 'working' && t.helperId)
    .map((t, i) => {
      const helper = t.helperId as string;
      const run: HelperRun = {
        id: `run_${helper.replace('helper_', '')}` as HelperRun['id'],
        helperId: t.helperId as HelperRun['helperId'],
        taskId: t.id,
        state: 'working',
        line: t.line ?? t.title,
        stepsDone: Math.max(1, t.steps.filter((s) => s.state === 'done').length),
        stepsTotal: t.steps.length,
        viewKind: RUN_VIEW[helper] ?? 'steps',
        spentUsd: t.spentUsd,
        capUsd: 2,
        startedAt: tueAt(`08:${15 + i * 5}`),
      };
      reg.ref('runs', 'run', run.id, run);
      return run;
    });
