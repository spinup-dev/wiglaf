// Read commands that answer from mail, the calendar, the library, rooms, schedule, computers and memory.
import type { Found, LibraryItem } from '../../../../protocol/src/index.ts';
import type { Handler } from './page.ts';
import { argString, includesWords, page, refOf } from './page.ts';

export const contentHandlers: Record<string, Handler> = {
  'mail.threads': (world, args) => {
    const words = argString(args, 'words').toLowerCase();
    let rows = world.mail;
    if (args.show === 'needs_answer') rows = rows.filter((m) => m.needsAnswer);
    if (words) rows = rows.filter((m) => includesWords(`${m.subject} ${m.from} ${m.line}`, words));
    return page(rows);
  },

  'calendar.events': (world, args) => {
    const from = typeof args.from === 'number' ? args.from : Number.NEGATIVE_INFINITY;
    const until = typeof args.until === 'number' ? args.until : Number.POSITIVE_INFINITY;
    return world.calendar.filter((e) => e.from < until && e.until > from);
  },

  'activity.page': (world, args) => {
    const kind = argString(args, 'kind');
    const rows = kind ? world.activity.filter((l) => l.kind === kind) : world.activity;
    return page(rows);
  },

  'library.list': (world, args) => {
    const words = argString(args, 'words').toLowerCase();
    const rows: LibraryItem[] = world.files
      .filter((f) => !words || f.title.toLowerCase().includes(words))
      .map((f) => ({
        ref: refOf(world, f, `item://files/artifact/${f.id}`),
        title: f.title,
        kind: f.kind,
        madeBy: f.madeBy,
        updatedAt: f.updatedAt,
      }));
    return page(rows);
  },

  'rooms.list': (world) => world.channels,
  'rooms.messages': (world, args) =>
    page(world.messages.filter(() => argString(args, 'channel') === 'channel_march_launch')),

  'schedule.list': (world) => ({
    runs: world.watches,
    paused: false,
    quiet: { from: '22:00', until: '07:30' },
  }),
  'workflows.list': (world) => page(world.workflows),

  'computers.list': (world) => ({
    computers: world.computers,
    used: { computerMs: world.usage.computerMs.used, browserMs: world.usage.browserMs.used },
    limits: { computerMs: world.usage.computerMs.cap, browserMs: world.usage.browserMs.cap },
  }),

  'memory.find': (world, args) => {
    const words = argString(args, 'words');
    return world.memory.filter((m) => !words || includesWords(`${m.topic} ${m.content}`, words));
  },

  'search.find': (world, args): Found => {
    const words = argString(args, 'words');
    const items: Found['items'] = [
      ...world.tasks.map((t) => ({ ref: refOf(world, t, `item://tasks/task/${t.id}`), title: t.title, line: t.line ?? t.status, kind: 'task' as const })),
      ...world.files.map((f) => ({ ref: refOf(world, f, `item://files/artifact/${f.id}`), title: f.title, line: f.kind, kind: 'file' as const })),
      ...world.mail.map((m) => ({ ref: refOf(world, m, `item://mail/message/${m.id}`), title: m.subject, line: m.from, kind: 'message' as const })),
    ].filter((item) => !words || includesWords(`${item.title} ${item.line}`, words));
    return { items, commands: [] };
  },
};
