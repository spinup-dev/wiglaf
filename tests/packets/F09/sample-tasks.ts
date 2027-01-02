// The sample tasks block: a read, a create, a status change and a person-only command
// that calls the mail block, so SHP-5 and BLK-3 can watch a cross-block consequential call.
import type {
  BlockCommand,
  BlockContext,
  BlockManifest,
  CardModel,
  InputOf,
  OutputOf,
  Task,
  TaskId,
  UserId,
} from '../../../packages/protocol/src/index.ts';
import { refOf, taskId } from './fakes.ts';
import { io, SAMPLE_MAIL, type SampleProbes } from './sample-shared.ts';

const taskCard = (task: Task): CardModel => ({
  ref: refOf('tasks', 'task', task.id),
  title: task.title,
  lines: [`Status: ${task.status}`],
  state: {
    words: task.status === 'resolved' ? 'Done' : 'Working',
    tone: task.status === 'resolved' ? 'good' : 'working',
  },
  buttons: [{ label: 'Open task', action: { kind: 'open', ref: refOf('tasks', 'task', task.id) } }],
});

export const makeTasksBlock = (probes: SampleProbes, allowedUsers?: ReadonlySet<UserId>): BlockManifest => {
  let seq = 0;
  const previousStatus = new Map<TaskId, Task['status']>();
  const canSee = (ctx: BlockContext): boolean =>
    !allowedUsers || allowedUsers.has((ctx.by.onBehalfOf ?? ctx.by.id) as UserId);

  const list: BlockCommand<InputOf<'tasks.list'>, OutputOf<'tasks.list'>> = {
    id: 'tasks.list',
    version: '1',
    title: () => 'List tasks',
    ...io('tasks.list'),
    risk: 'read',
    usedBy: 'both',
    run: async (ctx) => {
      const { rows } = (await ctx.work?.tasks.list()) ?? { rows: [] };
      const open = rows.filter((t) => t.status !== 'resolved' && t.status !== 'suggested').length;
      return { ok: true, value: { rows, counts: { open, needYou: 0 } } };
    },
  };

  const create: BlockCommand<InputOf<'tasks.create'>, OutputOf<'tasks.create'>> = {
    id: 'tasks.create',
    version: '1',
    title: (input) => `Create task ${input.title}`,
    ...io('tasks.create'),
    risk: 'change',
    usedBy: 'both',
    run: async (ctx, input) => {
      seq += 1;
      const id = taskId(`task-${seq}`);
      const now = ctx.now();
      const row: Task = {
        id,
        title: input.title,
        status: input.start ? 'working' : 'ready_for_review',
        startedBy: { kind: 'person', id: (ctx.by.onBehalfOf ?? ctx.by.id) as UserId },
        steps: [],
        results: [],
        notes: [],
        spentUsd: 0,
        createdAt: now,
        updatedAt: now,
      };
      await ctx.work?.tasks.put(row);
      return { ok: true, value: row };
    },
    undo: async (ctx, _input, output) => {
      await ctx.work?.tasks.remove(output.id);
      return { ok: true, value: undefined };
    },
  };

  const setDone: BlockCommand<InputOf<'tasks.set_done'>, OutputOf<'tasks.set_done'>> = {
    id: 'tasks.set_done',
    version: '1',
    title: () => 'Mark task done',
    ...io('tasks.set_done'),
    risk: 'change',
    usedBy: 'both',
    run: async (ctx, input) => {
      const found = await ctx.work?.tasks.get(input.taskId);
      if (!found?.ok) return { ok: false, error: { code: 'NOT_FOUND', detail: input.taskId } };
      previousStatus.set(input.taskId, found.value.status);
      const updated: Task = { ...found.value, status: input.done ? 'resolved' : 'working', updatedAt: ctx.now() };
      await ctx.work?.tasks.put(updated);
      return { ok: true, value: undefined };
    },
    undo: async (ctx, input) => {
      const found = await ctx.work?.tasks.get(input.taskId);
      if (!found?.ok) return { ok: false, error: { code: 'NOT_FOUND', detail: input.taskId } };
      const restored: Task = { ...found.value, status: previousStatus.get(input.taskId) ?? 'working' };
      await ctx.work?.tasks.put(restored);
      return { ok: true, value: undefined };
    },
  };

  const dismiss: BlockCommand<InputOf<'tasks.dismiss'>, OutputOf<'tasks.dismiss'>> = {
    id: 'tasks.dismiss',
    version: '1',
    title: () => 'Dismiss task',
    ...io('tasks.dismiss'),
    risk: 'change',
    usedBy: 'person',
    run: async (ctx) => {
      // Cross-block call into mail.send to verify SHP-5 and BLK-3.
      const res = await ctx.call('mail.send', SAMPLE_MAIL);
      probes.lastCrossBlockResult = res;
      if (!res.ok) return res;
      return { ok: true, value: undefined };
    },
    undo: async () => ({ ok: true, value: undefined }),
  };

  return {
    id: 'tasks',
    version: '1.0.0',
    name: 'Tasks',
    icon: 'check',
    stores: 'platform',
    pages: [{ path: '/tasks', size: 'page' }],
    bar: 'always',
    settings: { title: 'Tasks', order: 20 },
    items: [
      {
        type: 'task',
        exportAs: ['md', 'original'],
        card: async (ctx, ref) => {
          if (!canSee(ctx)) return { ok: false, error: { code: 'NOT_FOUND', detail: 'no access' } };
          const id = taskId(ref.split('/').at(-1) ?? '');
          const found = await ctx.work?.tasks.get(id);
          if (!found?.ok) return { ok: false, error: { code: 'NOT_FOUND', detail: ref } };
          return { ok: true, value: taskCard(found.value) };
        },
      },
    ],
    commands: [list, create, setDone, dismiss],
    events: ['tasks.changed'],
  };
};
