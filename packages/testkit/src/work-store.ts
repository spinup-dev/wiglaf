import type {
  Approval,
  ArtifactComment,
  Chat,
  ChatMessage,
  ClientCommand,
  Habit,
  Helper,
  HelperRun,
  LiveScreen,
  Result,
  SharedStore,
  StandingRule,
  Task,
  Watch,
  Workflow,
  WorkflowRun,
  WorkflowStepRun,
  WorkStore,
} from '../../protocol/src/index.ts';
import { decideCard } from './cards.ts';
import type { PortSuite } from './clock.ts';
import { fail, nowOf, ok, type Timed } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { Once } from './once.ts';
import type { Rows } from './rows.ts';
import { APPROVAL, sampleHelper, sampleTask } from './samples.ts';
import { keptTable, rowsOf, seenTable } from './tables.ts';

/** What the tables hold at first. Some are written only by the engine, so this is the only way to fill them. */
export interface WorkRows {
  chats: readonly Chat[];
  messages: readonly ChatMessage[];
  tasks: readonly Task[];
  approvals: readonly Approval[];
  standingRules: readonly StandingRule[];
  runs: readonly HelperRun[];
  schedules: readonly Watch[];
  screens: readonly LiveScreen[];
  habits: readonly Habit[];
  comments: readonly ArtifactComment[];
  workflows: readonly Workflow[];
  workflowRuns: readonly (WorkflowRun & { steps: readonly WorkflowStepRun[] })[];
}
export interface WorkStoreOptions extends Timed {
  rows?: Partial<WorkRows>;
}
type Known = { approvals: Rows<Approval>; tasks: Rows<Task>; runs: Rows<HelperRun>; screens: Rows<LiveScreen> };

/** What a command is about has to be there. A turn, a question and a hand aren't in these tables, so the fake believes those. */
const isThere = (command: ClientCommand, { approvals, tasks, runs, screens }: Known): boolean => {
  if ('approvalId' in command) return approvals.get(command.approvalId) !== undefined;
  if ('screenId' in command) return screens.get(command.screenId) !== undefined;
  const about = command.type === 'steer' ? command.to : command.type === 'control_run' ? command.of : command;
  if ('runId' in about) return runs.get(about.runId) !== undefined;
  return 'taskId' in about ? tasks.get(about.taskId) !== undefined : true;
};

/** Plays the engine as far as the tables go: a yes is kept with its card, once. */
const engineOf = (known: Known, now: () => number): WorkStore['send'] => {
  const done = new Once<Result<unknown>>();
  const act = (command: ClientCommand): Result<unknown> => {
    if (!isThere(command, known)) return fail('NOT_FOUND', `${command.type} is about something that isn't there`);
    if (command.type !== 'decide_approval') return ok({ command: command.type });
    const card = known.approvals.get(command.approvalId);
    const decided = decideCard(card, command, now());
    if (card && decided.ok) known.approvals.put(card.id, { ...card, status: decided.value, decidedAt: now() });
    return decided;
  };
  return async (command) => {
    if (!('idempotencyKey' in command)) return act(command);
    const answer = done.run(command.idempotencyKey, command, () => act(command));
    return answer.ok ? answer.value : answer;
  };
};

export const fakeWorkStore = (options: WorkStoreOptions = {}): WorkStore => {
  const { rows = {} } = options;
  const known = {
    approvals: rowsOf(rows.approvals),
    tasks: rowsOf(rows.tasks),
    runs: rowsOf(rows.runs),
    screens: rowsOf(rows.screens),
  };
  return {
    chats: keptTable(rowsOf(rows.chats)),
    messages: seenTable(rowsOf(rows.messages)),
    tasks: keptTable(known.tasks),
    approvals: seenTable(known.approvals),
    standingRules: keptTable(rowsOf(rows.standingRules)),
    runs: seenTable(known.runs),
    schedules: seenTable(rowsOf(rows.schedules)),
    screens: keptTable(known.screens),
    habits: keptTable(rowsOf(rows.habits)),
    comments: keptTable(rowsOf(rows.comments)),
    workflows: keptTable(rowsOf(rows.workflows)),
    workflowRuns: seenTable(rowsOf(rows.workflowRuns)),
    send: engineOf(known, nowOf(options)),
  };
};

export const workStoreSuite: PortSuite<WorkStore> = async (make) => {
  const store = await make();
  const task = sampleTask();
  const { title } = task;
  expectOk(await store.tasks.put(task), 'WorkStore.tasks.put');
  task.title = 'Never saved';
  const got = expectOk(await store.tasks.get(task.id), 'WorkStore.tasks.get');
  assert(got.title === title, 'WorkStore.tasks.get must return the task as it was saved');
  const listed = await store.tasks.list({ status: 'working' });
  assert(
    listed.rows.some((row) => row.id === task.id),
    'WorkStore.tasks.list must list the task',
  );
  expectOk(await store.tasks.remove(task.id), 'WorkStore.tasks.remove');
  expectErr(await store.tasks.get(task.id), 'NOT_FOUND', 'WorkStore.tasks.get removed');
  expectOk(await store.send({ type: 'resume', lastSeq: 0 }), 'WorkStore.send');
  const yes = {
    approvalId: APPROVAL,
    decision: 'approve',
    argsHash: '0'.repeat(64),
    idempotencyKey: 'suite-1',
  } as const;
  const decided = await store.send({ type: 'decide_approval', ...yes });
  expectErr(decided, 'NOT_FOUND', 'WorkStore.send of a yes for a card that is not there');
};

export interface SharedStoreOptions {
  helpers?: readonly Helper[];
  /** What `query` gives. Left out: no rows, whatever was asked. */
  answer?: (sql: string, args: readonly unknown[]) => readonly unknown[];
}

export const fakeSharedStore = ({ helpers = [], answer = () => [] }: SharedStoreOptions = {}): SharedStore => ({
  helpers: keptTable(rowsOf(helpers)),
  query: async <T>(sql: string, args: readonly unknown[] = []) => structuredClone(answer(sql, args)) as readonly T[],
});

export const sharedStoreSuite: PortSuite<SharedStore> = async (make) => {
  const store = await make();
  const helper = sampleHelper();
  expectOk(await store.helpers.put(helper), 'SharedStore.helpers.put');
  const got = expectOk(await store.helpers.get(helper.id), 'SharedStore.helpers.get');
  assert(got.name === helper.name, 'SharedStore.helpers.get must return the helper');
  const rows = await store.query<{ n: number }>('select 1 as n');
  assert(Array.isArray(rows), 'SharedStore.query must return an array');
  expectOk(await store.helpers.remove(helper.id), 'SharedStore.helpers.remove');
  expectErr(await store.helpers.get(helper.id), 'NOT_FOUND', 'SharedStore.helpers.get removed');
};
