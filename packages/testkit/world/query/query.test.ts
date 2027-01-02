import { expect, test } from 'vitest';
import { type CommandId, schemas } from '../../../protocol/src/index.ts';
import { momentOf } from '../clock.ts';
import { makeLanternWorld } from '../make-world.ts';
import { ALL_ANSWERED, ANSWERED, queryWorld } from './index.ts';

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
  'chat.messages': { channelId: 'chat_agent_meera' },
  'chat.around': { channelId: 'chat_agent_meera' },
};
const ask = (command: CommandId, args: Record<string, unknown> = ARGS[command] ?? {}) =>
  queryWorld(world, { command, args });

test.each(ALL_ANSWERED)('%s answers in the shape of the contract', (command) => {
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

test('the plan is for the owner, and for the others it looks like a command that is not there', () => {
  expect(ALL_ANSWERED.filter((command) => !ANSWERED.includes(command))).toEqual(['billing.get']);
  for (const as of ['Dev', 'Lina', 'Kabir', null]) {
    const asked = () => queryWorld(makeLanternWorld({ as }), { command: 'billing.get', args: {} });
    expect(asked).toThrow(`There is no billing.get for ${as ?? 'nobody'} in this world`);
  }
});

test('Dev is told how many helpers work on the rest, and not on what', () => {
  const at = momentOf('11:40');
  const today = (as: string) => queryWorld(makeLanternWorld({ at, as }), { command: 'today.get', args: {} });
  expect(today('Dev')).toMatchObject({ runs: [{ taskId: 'task_sign_up' }], moreRuns: 3 });
  expect(today('Lina')).toMatchObject({ runs: [], moreRuns: 4 });
  expect(today('Meera')).toMatchObject({ runs: { length: 4 }, moreRuns: 0 });
});

test('the chat knows what it is about', () => {
  expect(ask('chat.around')).toMatchObject({
    files: { length: 4 },
    people: ['item://contacts/person/kiran', 'item://contacts/person/anu', 'item://contacts/person/rohan-mehta'],
    tasks: [{ id: 'task_badges' }, { id: 'task_venue' }, { id: 'task_photographers' }],
  });
});

test('everyone has a chat of their own, and nobody opens another one', () => {
  const dev = makeLanternWorld({ as: 'Dev' });
  expect(queryWorld(dev, { command: 'chat.chats', args: {} })).toMatchObject([{ agentId: 'agent_dev', kind: 'main' }]);
  const open = (channelId: string) => queryWorld(dev, { command: 'chat.messages', args: { channelId } });
  expect(open('chat_agent_dev')).toEqual({ rows: [] });
  expect(() => open('chat_agent_meera')).toThrow('There is no chat chat_agent_meera in this world');
});

test('a new person starts with five helpers, three places to connect and nothing of Lantern', () => {
  const newcomer = makeLanternWorld({ as: 'a new person' });
  const say = (command: CommandId) => queryWorld(newcomer, { command, args: {} });
  expect(say('welcome.get')).toMatchObject({ done: false, places: [{ connected: false }, {}, { provider: 'slack' }] });
  expect(say('helpers.list')).toHaveLength(5);
  expect(say('today.get')).toMatchObject({ brief: null, runs: [], moreRuns: 0, counts: { open: 0, needYou: 0 } });
  for (const command of ANSWERED.filter((id) => schemas.server.commands[id].input.safeParse({}).success)) {
    expect(schemas.server.commands[command].output.safeParse(say(command)).error, command).toBeUndefined();
  }
  expect(JSON.stringify(newcomer)).not.toMatch(/lantern|meera|dev shah|lina/i);
});

test('an empty cell is neither less nor more', () => {
  const costs = (is: string) => {
    const query = { where: [{ field: 'cost', is, value: 20_000 }] };
    const said = ask('records.find', { baseId: 'base_march_launch', table: 'budget', query });
    return (said as { rows: { values: { item: string } }[] }).rows.map(({ values }) => values.item);
  };
  expect(costs('less')).toEqual(['Badges', 'Flowers']);
  expect(costs('more')).toEqual(['Venue', 'Catering', 'Photographer']);
});
