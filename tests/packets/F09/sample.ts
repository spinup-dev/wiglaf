// Four sample blocks, one for each place where a block may keep things, and two products made of them. They keep nothing in
// memory, so a new bus over the same stores is the same workspace after a restart.
import type { BlockManifest, ProductDefinition, Task, UserId } from '../../../packages/protocol/src/index.ts';
import { block, command, done, idIn, MAIL, notThere } from './sample-shared.ts';

const putTask = async (
  ctx: Parameters<BlockManifest['items'][number]['card']>[0],
  id: Task['id'],
  to: Partial<Task>,
) => {
  const found = await ctx.work?.tasks.get(id);
  if (!found?.ok) return notThere(id);
  const { capUsd, ...rest } = { ...found.value, ...to };
  await ctx.work?.tasks.put(capUsd === undefined ? rest : { ...rest, capUsd });
  return done;
};
const tasks = block({
  id: 'tasks',
  name: 'Tasks',
  stores: 'platform',
  pages: [{ path: '/tasks', size: 'page' }],
  bar: 'always',
  settings: { title: 'Your tasks', order: 20 },
  events: ['tasks.changed'],
  items: [
    {
      type: 'task',
      exportAs: ['md'],
      card: async (ctx, ref) => {
        const found = await ctx.work?.tasks.get(idIn(ref) as Task['id']);
        if (!found?.ok) return notThere(ref);
        const buttons = [{ label: 'Open the task', action: { kind: 'open' as const, ref } }];
        return { ok: true, value: { ref, title: found.value.title, lines: [found.value.status], buttons } };
      },
    },
  ],
  commands: [
    command('tasks.list', {
      title: () => 'Look at the tasks',
      run: async (ctx) => {
        const rows = (await ctx.work?.tasks.list())?.rows ?? [];
        return { ok: true, value: { rows, counts: { open: rows.length, needYou: 0 } } };
      },
    }),
    command('tasks.create', {
      title: ({ title }) => `Make the task ${title}?`,
      run: async (ctx, { title, start }) => {
        const count = (await ctx.work?.tasks.list())?.rows.length ?? 0;
        const task: Task = {
          id: `task-${count + 1}` as Task['id'],
          title,
          status: start ? 'working' : 'ready_for_review',
          startedBy: { kind: 'person', id: (ctx.by.onBehalfOf ?? ctx.by.id) as UserId },
          steps: [],
          results: [],
          notes: [],
          spentUsd: 0,
          createdAt: ctx.now(),
          updatedAt: ctx.now(),
        };
        await ctx.work?.tasks.put(task);
        return { ok: true, value: task };
      },
      undo: async (ctx, _input, { id }) => (await ctx.work?.tasks.remove(id)) ?? done,
    }),
    command('tasks.set_done', {
      title: () => 'Tick it off?',
      run: (ctx, { taskId, done: isDone }) => putTask(ctx, taskId, { status: isDone ? 'resolved' : 'working' }),
      undo: (ctx, { taskId, done: isDone }) => putTask(ctx, taskId, { status: isDone ? 'working' : 'resolved' }),
    }),
    // Only for a person. The sample sets a limit only where there was none, so its undo takes it away.
    command('tasks.set_cap', {
      title: () => 'Change the limit?',
      run: (ctx, { taskId, usd }) => putTask(ctx, taskId, { capUsd: usd }),
      undo: async (ctx, { taskId }) => {
        const found = await ctx.work?.tasks.get(taskId);
        if (!found?.ok) return notThere(taskId);
        const { capUsd: _, ...rest } = found.value;
        await ctx.work?.tasks.put(rest);
        return done;
      },
    }),
  ],
});

/** A document is its lines. The sample only puts new ones at the top. */
const docs = block({
  id: 'docs',
  name: 'Documents',
  stores: 'files',
  pages: [{ path: '/docs', size: 'page' }],
  settings: { title: 'Your documents', order: 10 },
  items: [
    {
      type: 'doc',
      exportAs: ['docx', 'pdf', 'md'],
      artifactKind: 'doc',
      card: async (ctx, ref) => {
        const found = await ctx.files.read(ref);
        if (!found.ok) return notThere(ref);
        const [title = '', ...lines] = new TextDecoder().decode(found.value.body).split('\n');
        return { ok: true, value: { ref, title, lines, buttons: [] } };
      },
    },
  ],
  commands: [
    command('docs.get', {
      title: () => 'Read the document',
      run: async (ctx, { ref }) => {
        const found = await ctx.files.read(ref);
        if (!found.ok) return notThere(ref);
        const blocks = new TextDecoder().decode(found.value.body).split('\n');
        return { ok: true, value: { title: blocks[0] ?? '', hash: found.value.hash, blocks } };
      },
    }),
    command('docs.change', {
      title: () => 'Change the document?',
      run: async (ctx, { ref, ops }) => {
        const found = await ctx.files.read(ref);
        if (!found.ok) return notThere(ref);
        const added = ops.flatMap((op) => (op.op === 'insert' ? op.blocks : []));
        const text = [...added, new TextDecoder().decode(found.value.body)].join('\n');
        return ctx.files.save(ref, new TextEncoder().encode(text), { kind: 'doc' });
      },
      undo: async (ctx, { ref, ops }) => {
        const found = await ctx.files.read(ref);
        if (!found.ok) return notThere(ref);
        const count = ops.flatMap((op) => (op.op === 'insert' ? op.blocks : [])).length;
        const text = new TextDecoder().decode(found.value.body).split('\n').slice(count).join('\n');
        const saved = await ctx.files.save(ref, new TextEncoder().encode(text), { kind: 'doc' });
        return saved.ok ? done : saved;
      },
    }),
  ],
});

type Row = { id: string; name: string; at: number };
const records = block({
  id: 'records',
  name: 'Customers',
  stores: 'base',
  pages: [{ path: '/records', size: 'page' }],
  settings: { title: 'Your customers', order: 30 },
  items: [
    {
      type: 'customer',
      exportAs: ['csv', 'xlsx'],
      card: async (ctx, ref) => {
        const found = await ctx.base(BASE).read('SELECT * FROM customers WHERE id = ?', [idIn(ref)]);
        const row = found.ok ? (found.value[0] as Row | undefined) : undefined;
        return row ? { ok: true, value: { ref, title: row.name, lines: ['Lead'], buttons: [] } } : notThere(ref);
      },
    },
  ],
  commands: [
    command('records.add', {
      title: () => 'Add a customer?',
      run: async (ctx, { baseId, values }) => {
        const all = await ctx.base(baseId).read('SELECT id FROM customers');
        const id = `customer-${(all.ok ? all.value.length : 0) + 1}`;
        await ctx
          .base(baseId)
          .write('INSERT INTO customers (id, name, at) VALUES (?, ?, ?)', [id, values.name, ctx.now()]);
        const ref = `item://records/customer/${id}` as const;
        return { ok: true, value: { id: id as never, ref, values, revision: 1, updatedAt: ctx.now() } };
      },
      undo: (ctx, { baseId }, { id }) => ctx.base(baseId).write('DELETE FROM customers WHERE id = ?', [id]),
    }),
  ],
});
export const BASE = 'base-customers' as Parameters<Parameters<(typeof records.items)[0]['card']>[0]['base']>[0];

/** `outbox` is the world outside: whatever lies there has left. */
const mail = (outbox: string[]): BlockManifest =>
  block({
    id: 'mail',
    name: 'Mail',
    stores: 'nothing',
    pages: [{ path: '/mail', size: 'page' }],
    commands: [
      command('mail.send', {
        title: ({ to, cc }) => `Send this email to ${to.length + cc.length} people?`,
        effect: async (_ctx, { to, cc, subject, body, connectionId }) => ({
          yesLabel: `Send to ${to.length + cc.length} people`,
          destination: `${to.length + cc.length} people`,
          account: { connectionId, label: 'meera@lantern.example' },
          recipients: [
            ...to.map((address) => ({ address, as: 'to' as const })),
            ...cc.map((address) => ({ address, as: 'cc' as const })),
          ],
          files: [],
          subject,
          body,
        }),
        run: async (_ctx, { subject }) => {
          outbox.push(subject);
          return { ok: true, value: { id: `mail-${outbox.length}` } };
        },
      }),
    ],
  });

export const sampleBlocks = (outbox: string[]): BlockManifest[] => [tasks, docs, records, mail(outbox)];
export { MAIL };

const product = (id: string, blocks: string[], home: ProductDefinition['home']): ProductDefinition => ({
  id,
  hosts: [`${id}.example`],
  actorKind: 'agent',
  defaultSandboxTier: 1,
  defaultBrowserTier: 1,
  brief: true,
  blocks: blocks.map((name) => ({ id: name })),
  home,
  layout: 'deck',
});
export const ASSISTANT = product('assistant', ['tasks', 'docs', 'records', 'mail'], 'today');
export const SALES = product('sales', ['records', 'tasks', 'mail'], 'block:records');
