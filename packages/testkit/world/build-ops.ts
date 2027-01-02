// Computers, the hourly watch and the invoice workflow: the self-running parts of the workspace.
import type { Computer, Watch, Workflow } from '../../../protocol/src/index.ts';
import { arr, num, obj, section, str } from './story.ts';
import { tueClock } from './time.ts';
import { helperIdOf } from './build-people.ts';
import type { Registry } from './registry.ts';

const parseDate = (s: string): number => Date.parse(`${s}T14:20:00+05:30`);

const PLACE_KIND: Record<string, { place: Computer['place']; kind: Computer['kind'] }> = {
  task: { place: 'task', kind: 'sandbox_t2' },
  browser: { place: 'browser', kind: 'browser_t2' },
  kept: { place: 'kept', kind: 'sandbox_t1' },
  own: { place: 'own', kind: 'companion_local' },
};

export const buildComputers = (reg: Registry): Computer[] =>
  arr(obj(section('computers')).rows).map((row) => {
    const c = obj(row);
    const id = str(c.id);
    const pk = PLACE_KIND[str(c.kind)] ?? PLACE_KIND.task;
    const state = str(c.state) === 'stopped' ? 'stopped' : 'running';
    const computer: Computer = {
      handId: `hand_${id}` as Computer['handId'],
      place: pk.place,
      kind: pk.kind,
      name: str(c.name),
      state,
      paused: false,
      ...(c.helper ? { helperId: helperIdOf(str(c.helper)) as Computer['helperId'] } : {}),
      ...(c.task ? { taskId: `t_${str(c.task).replace(/-/g, '_')}` as Computer['taskId'] } : {}),
      ...(c.doing ? { doing: str(c.doing) } : {}),
      ...(c.since ? { startedAt: tueClock(str(c.since)) } : {}),
      spentUsd: num(c.spent, 0),
      running: arr(c.running).map((r) => {
        const [name, line] = r as string[];
        return { name, line: line ?? name };
      }),
    };
    reg.ref('computers', 'computer', id, computer);
    return computer;
  });

export const buildWatches = (reg: Registry): Watch[] =>
  arr(section('watches')).map((row, i) => {
    const w = obj(row);
    const id = `watch_${i + 1}`;
    const watch: Watch = {
      id: id as Watch['id'],
      kind: 'web_page',
      title: str(w.name, 'Watch hotel prices'),
      personId: 'user_meera' as Watch['personId'],
      helperId: helperIdOf(str(w.helper, 'Scout')) as Watch['helperId'],
      instruction: 'Watch hotel prices for the launch and tell Meera when one is under ₹6,000.',
      cron: '0 * * * *',
      timeZone: 'Asia/Kolkata',
      words: str(w.every, 'Every hour, under ₹6,000'),
      condition: { of: 'price', is: 'under', value: num(w.under, 6000) },
      config: { query: 'hotels near Glasshouse Events Pune March 14' },
      dailyModelCalls: 1,
      enabled: true,
      lastLookAt: tueClock(str(w.lastLook, '09:00')),
      nextRunAt: tueClock(str(w.nextLook, '10:00')),
    };
    reg.ref('schedule', 'watch', id, watch);
    return watch;
  });

export const buildWorkflows = (reg: Registry): Workflow[] =>
  arr(section('workflows')).map((row, i) => {
    const w = obj(row);
    const id = `workflow_${i + 1}`;
    const workflow: Workflow = {
      id: id as Workflow['id'],
      title: str(w.name, 'Unpaid invoices'),
      version: 1,
      owner: 'user_meera' as Workflow['owner'],
      trigger: { kind: 'time', cron: '0 14 * * 5', timeZone: 'Asia/Kolkata', words: str(w.when, 'Fridays at 14:00') },
      first: 'find_late',
      steps: [
        { id: 'find_late', kind: 'command', title: 'Find late invoices', command: 'records.find', args: { table: 'invoices' }, then: 'ask' },
        { id: 'ask', kind: 'ask', title: 'Ask before sending', act: { command: 'mail.draft', args: { from: 'find_late' } }, together: true, then: null },
      ],
      enabled: true,
      capUsd: 1,
      timesRun: num(w.ran, 14),
      lastRunAt: parseDate(str(w.last, '2027-01-01')),
      updatedAt: parseDate(str(w.last, '2027-01-01')),
    };
    reg.ref('workflows', 'workflow', id, workflow);
    return workflow;
  });
