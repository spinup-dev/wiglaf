import { expect, test } from 'vitest';
import { type CommandId, schemas } from '../../../protocol/src/index.ts';
import { momentOf } from '../clock.ts';
import { makeLanternWorld } from '../make-world.ts';
import { ANSWERED, queryWorld } from './index.ts';

const world = makeLanternWorld();
const first = { taskId: world.tasks[0]?.id, channel: world.channels[0]?.id, helperId: world.helpers[0]?.id };
/** What each command needs to be asked. The others need nothing. */
const ARGS: Partial<Record<CommandId, Record<string, unknown>>> = {
  'approvals.get': { approvalId: 'approval_badges' },
  'tasks.get': { taskId: first.taskId },
  'helpers.get': { helperId: first.helperId },
  'schedule.day': { from: '2027-01-04', days: 7 },
  'workflows.get': { workflowId: world.workflows[0]?.id },
  'memory.find': { words: 'flowers' },
  'calendar.events': { from: momentOf('2027-01-04'), until: momentOf('2027-01-09') },
  'contacts.find': { words: 'rohan' },
  'contacts.phone': { ref: 'item://contacts/person/rohan-mehta' },
  'records.base': { baseId: 'base_customers' },
  'records.find': { baseId: 'base_customers', table: 'invoices' },
  'search.find': { words: 'glasshouse' },
  'rooms.get': { channel: first.channel },
  'rooms.messages': { channel: first.channel },
};
const ask = (command: CommandId, args: Record<string, unknown> = ARGS[command] ?? {}) =>
  queryWorld(world, { command, args });

test.each(ANSWERED)('%s answers in the shape of the contract', (command) => {
  const said = schemas.server.commands[command].output.safeParse(ask(command));
  expect(said.error?.issues ?? []).toEqual([]);
});

test('counts nine open tasks, and three that need Meera', () => {
  expect(ask('tasks.list')).toMatchObject({ counts: { open: 9, needYou: 3 }, rows: { length: 9 } });
});

test('finds three letters that need an answer at 9:35', () => {
  const later = makeLanternWorld({ at: momentOf('09:35') });
  const rows = { length: 3 };
  expect(queryWorld(later, { command: 'mail.threads', args: { show: 'needs_answer' } })).toMatchObject({ rows });
});

test('filters, sorts and pages the rows of a table', () => {
  const find = (more: object) => ask('records.find', { baseId: 'base_customers', table: 'customers', ...more });
  const names = (said: unknown) => (said as { rows: { values: { name: string } }[] }).rows.map((r) => r.values.name);
  const query = { where: [{ field: 'worth', is: 'more', value: 300_000 }], sort: [{ field: 'worth', down: true }] };
  expect(names(find({ query }))).toEqual(['Kaveri Textiles', 'Sahyadri Tours', 'Tamarind Foods']);
  expect(find({ limit: 3 })).toMatchObject({ rows: { length: 3 }, total: 7, cursor: '3' });
  expect(names(find({ limit: 3, cursor: '6' }))).toEqual(['Sahyadri Tours']);
});

test.each([
  ['a command that sends', 'mail.send', {}],
  ['one that is not there', 'madeup.read', {}],
  ['one whose name every object has', 'constructor', {}],
  ['one the story has nothing for', 'docs.get', { ref: 'item://docs/doc/venue-comparison' }],
  ['a wrong argument', 'tasks.list', { shows: 'now' }],
  ['a table that is not there', 'records.find', { baseId: 'base_customers', table: 'nothing' }],
])('refuses %s', (_, command, args) => {
  expect(() => queryWorld(world, { command: command as CommandId, args })).toThrow();
});
