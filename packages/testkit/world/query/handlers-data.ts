// Read commands that answer from records, approvals, tasks, people, usage and billing.
import type { Handler } from './page.ts';
import { argString, page, refOf } from './page.ts';

export const dataHandlers: Record<string, Handler> = {
  'records.find': (world, args) => {
    const table = argString(args, 'table');
    const rows = world.records.filter((r) => r.values.__table === table);
    return { ...page(rows), total: rows.length };
  },
  'records.bases': (world) => page(world.bases.map((b) => ({ id: b.id, name: b.name, ...(b.template ? { template: b.template } : {}) }))),
  'records.base': (world, args) => world.bases.find((b) => b.id === argString(args, 'baseId')) ?? world.bases[0],

  'approvals.waiting': (world) => world.approvals.filter((a) => a.status === 'pending'),
  'approvals.get': (world, args) => world.approvals.find((a) => a.id === argString(args, 'approvalId')) ?? null,
  'approvals.past': (world) => page(world.approvals),

  'tasks.list': (world, args) => {
    const show = argString(args, 'show');
    let rows = world.tasks;
    if (show === 'done') rows = rows.filter((t) => t.status === 'resolved');
    else if (show === 'up_next') rows = rows.filter((t) => t.status === 'suggested');
    else rows = rows.filter((t) => t.status !== 'resolved');
    const open = world.tasks.filter((t) => t.status !== 'suggested' && t.status !== 'resolved').length;
    const needYou = world.tasks.filter((t) => t.status === 'needs_input').length;
    return { ...page(rows), counts: { open, needYou } };
  },
  'tasks.get': (world, args) => {
    const task = world.tasks.find((t) => t.id === argString(args, 'taskId'));
    return task ? { ...task, runs: world.runs.filter((r) => r.taskId === task.id) } : null;
  },

  'helpers.list': (world) =>
    world.helpers.map((h) => {
      const run = world.runs.find((r) => r.helperId === h.id);
      return run ? { ...h, run } : { ...h };
    }),
  'helpers.runs': (world, args) =>
    world.runs.filter((r) => (!args.taskId || r.taskId === args.taskId) && (!args.live || r.state === 'working')),

  'usage.month': (world) => world.usage,
  'billing.get': (world) => world.billing,
  'people.list': (world) => ({
    members: world.people,
    invitations: world.invitations,
    membersMayAddTools: false,
  }),
  'connections.list': (world) => ({ connected: world.connections, more: [] }),
  'brief.get': (world) => world.brief,
  'contacts.phone': (world, args) => {
    const ref = argString(args, 'ref');
    const number = world.phones[ref as keyof typeof world.phones];
    return number ? { number } : null;
  },
  'contacts.find': (world, args) => {
    const words = argString(args, 'words').toLowerCase();
    return world.people
      .filter((p) => !words || p.name.toLowerCase().includes(words))
      .map((p) => ({ ref: refOf(world, p, `item://people/member/${p.id}`), name: p.name, email: p.email }));
  },
};
