import type {
  Approval,
  ArtifactComment,
  Chat,
  ChatMessage,
  ClientCommand,
  Habit,
  Helper,
  HelperId,
  HelperRun,
  LiveScreen,
  Memory,
  MemoryId,
  MemoryItem,
  RunId,
  SharedStore,
  StandingRule,
  Task,
  TaskId,
  Watch,
  Workflow,
  WorkflowRun,
  WorkflowRunId,
  WorkflowStepRun,
  WorkStore,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, expectErr, expectOk, fail, NOW, ok, okVoid } from './core.ts';
import { sampleHelper, sampleTask } from './samples.ts';
import { keptTable, seenTable } from './tables.ts';

export const fakeMemory = (): Memory => {
  let seq = 0;
  const items = new Map<string, MemoryItem>();
  return {
    find: async (words, limit, about) => {
      const needle = words.trim().toLowerCase();
      return [...items.values()]
        .filter((item) => {
          const text = `${item.topic} ${item.content}`.toLowerCase();
          const wordsMatch = needle.length === 0 || text.includes(needle);
          const helperMatch = about?.helperId === undefined || item.helperId === about.helperId;
          return wordsMatch && helperMatch;
        })
        .slice(0, limit);
    },
    save: async (item) => {
      seq += 1;
      const made: MemoryItem = {
        id: `mem-${seq}` as MemoryId,
        ...item,
        createdAt: NOW,
        updatedAt: NOW,
      };
      items.set(made.id, made);
      return ok(made);
    },
    fix: async (id, content) => {
      const found = items.get(id);
      if (!found) return fail('NOT_FOUND', 'memory not found');
      const updated: MemoryItem = { ...found, content, updatedAt: NOW };
      items.set(id, updated);
      return ok(updated);
    },
    forget: async (id) => {
      if (!items.delete(id)) return fail('NOT_FOUND', 'memory not found');
      return okVoid();
    },
  };
};

export const memorySuite: PortSuite<Memory> = async (make) => {
  const memory = await make();
  const saved = expectOk(
    await memory.save({
      scope: 'workspace',
      topic: 'venues',
      content: 'Prefer sunlit halls',
      isGuess: false,
      source: 'you_said_it',
      privacy: 'private_no_train',
    }),
    'Memory.save',
  );
  const found = await memory.find('sunlit', 10);
  assert(
    found.some((item) => item.id === saved.id),
    'Memory.find must find the saved memory',
  );
  const fixed = expectOk(await memory.fix(saved.id, 'Prefer quiet sunlit halls'), 'Memory.fix');
  assert(fixed.content === 'Prefer quiet sunlit halls', 'Memory.fix must change the content');
  expectOk(await memory.forget(saved.id), 'Memory.forget');
  const after = await memory.find('sunlit', 10);
  assert(!after.some((item) => item.id === saved.id), 'Memory.forget must remove the memory');
};

export const fakeWorkStore = (): WorkStore => {
  const chats = new Map<string, Chat>();
  const messages = new Map<string, ChatMessage>();
  const tasks = new Map<string, Task>();
  const approvals = new Map<string, Approval>();
  const standingRules = new Map<string, StandingRule>();
  const runs = new Map<string, HelperRun>();
  const schedules = new Map<string, Watch>();
  const screens = new Map<string, LiveScreen>();
  const habits = new Map<string, Habit>();
  const comments = new Map<string, ArtifactComment>();
  const workflows = new Map<string, Workflow>();
  const workflowRuns = new Map<string, WorkflowRun & { steps: readonly WorkflowStepRun[] }>();
  return {
    chats: keptTable<Chat, Chat['id']>(chats),
    messages: seenTable<ChatMessage, ChatMessage['id']>(messages),
    tasks: keptTable<Task, TaskId>(tasks),
    approvals: seenTable<Approval, Approval['id']>(approvals),
    standingRules: keptTable<StandingRule, string>(standingRules),
    runs: seenTable<HelperRun, RunId>(runs),
    schedules: seenTable<Watch, Watch['id']>(schedules),
    screens: keptTable<LiveScreen, LiveScreen['id']>(screens),
    habits: keptTable<Habit, Habit['id']>(habits),
    comments: keptTable<ArtifactComment, ArtifactComment['id']>(comments),
    workflows: keptTable<Workflow, Workflow['id']>(workflows),
    workflowRuns: seenTable<WorkflowRun & { steps: readonly WorkflowStepRun[] }, WorkflowRunId>(workflowRuns),
    send: async (command: ClientCommand) => ok({ command: command.type }),
  };
};

export const workStoreSuite: PortSuite<WorkStore> = async (make) => {
  const store = await make();
  const task = sampleTask();
  expectOk(await store.tasks.put(task), 'WorkStore.tasks.put');
  const got = expectOk(await store.tasks.get(task.id), 'WorkStore.tasks.get');
  assert(got.title === task.title, 'WorkStore.tasks.get must return the task');
  const listed = await store.tasks.list();
  assert(
    listed.rows.some((row) => row.id === task.id),
    'WorkStore.tasks.list must list the task',
  );
  expectOk(await store.tasks.remove(task.id), 'WorkStore.tasks.remove');
  expectErr(await store.tasks.get(task.id), 'NOT_FOUND', 'WorkStore.tasks.get removed');
  expectOk(await store.send({ type: 'resume', lastSeq: 0 }), 'WorkStore.send');
};

export const fakeSharedStore = (): SharedStore => {
  const helpers = new Map<string, Helper>();
  return {
    helpers: keptTable<Helper, HelperId>(helpers),
    query: async <T>(_sql: string, _args?: readonly unknown[]): Promise<readonly T[]> => [],
  };
};

export const sharedStoreSuite: PortSuite<SharedStore> = async (make) => {
  const store = await make();
  const helper = sampleHelper();
  expectOk(await store.helpers.put(helper), 'SharedStore.helpers.put');
  const got = expectOk(await store.helpers.get(helper.id), 'SharedStore.helpers.get');
  assert(got.name === helper.name, 'SharedStore.helpers.get must return the helper');
  const rows = await store.query<{ n: number }>('select 1 as n');
  assert(Array.isArray(rows), 'SharedStore.query must return an array');
  expectOk(await store.helpers.remove(helper.id), 'SharedStore.helpers.remove');
};
