// BLK-2: a person and a helper get the same result from the same command, and both are in the log. For each command.
import { describe, expect, it } from 'vitest';
import { type Caller, COMMANDS, type CommandId } from '../../../packages/protocol/src/index.ts';
import { helper, holds, makeLand, person, WS } from './fakes.ts';
import { BASE, MAIL } from './sample.ts';
import { block, command, done } from './sample-shared.ts';
import { fill, openWorld } from './world.ts';

/** Every command of the sample that both may use, over the items that fill() makes. */
const CASES: [CommandId, unknown][] = [
  ['tasks.list', {}],
  ['tasks.create', { title: 'Ask three caterers', start: true }],
  ['tasks.set_done', { taskId: 'task-1', done: true }],
  ['docs.get', { ref: 'item://docs/doc/doc-1' }],
  ['docs.change', { ref: 'item://docs/doc/doc-1', ops: [{ op: 'insert', after: null, blocks: ['Plan'] }] }],
  ['records.add', { baseId: BASE, table: 'customers', values: { name: 'Kaveri Textiles' } }],
  ['mail.send', MAIL],
];

/** A block that turns others on, which takes a right of its own. `set` holds each run. */
const toolsPage = (set: string[]) =>
  block({
    id: 'tools',
    stores: 'platform',
    commands: [
      command('blocks.set_on', {
        title: () => 'Turn it on?',
        run: async (_ctx, { id }) => {
          set.push(id);
          return done;
        },
        undo: async () => done,
      }),
    ],
  });

/** In a workspace of its own, so nothing that one did is there for the other. */
const runAs = async (caller: Caller, id: CommandId, input: unknown) => {
  const world = await openWorld();
  await fill(world, 'Lantern');
  const before = world.land.audit.lines.length;
  const answer = await world.bus.run(caller, id, input, 'the-key');
  const lines = world.land.audit.lines.slice(before).filter(({ action }) => action === id);
  return { answer, lines, data: await holds(world.land, WS) };
};

describe('BLK-2, the same command for a person and for a helper', () => {
  it.each(CASES)('%s gives both the same, and writes one line for each', async (id, input) => {
    const [byPerson, byHelper] = [await runAs(person(), id, input), await runAs(helper(), id, input)];
    if (COMMANDS[id].risk === 'consequential') {
      // Each waits for a card of its own. BLK-3 looks at the cards.
      expect([byPerson.answer.kind, byHelper.answer.kind]).toEqual(['waiting', 'waiting']);
    } else {
      expect(byPerson.answer.kind).toBe('done');
      expect(byHelper.answer).toEqual(byPerson.answer);
    }
    expect(byHelper.data).toEqual(byPerson.data);

    expect(byPerson.lines).toMatchObject([{ by: { type: 'person', id: 'user-meera' }, onBehalfOf: 'user-meera' }]);
    expect(byHelper.lines).toMatchObject([{ by: { type: 'agent' }, onBehalfOf: 'user-meera' }]);
    expect(['agent-meera', 'helper-ledger']).toContain(byHelper.lines[0]?.by.id);
  });

  it('the cases above are all the commands that both may use', async () => {
    const { blocks } = await openWorld();
    const both = blocks.flatMap(({ commands }) => commands).filter(({ usedBy }) => usedBy === 'both');
    expect(both.map(({ id }) => id).sort()).toEqual(CASES.map(([id]) => id).sort());
  });
});

describe('BLK-2, the same checks for both', () => {
  const callers = [
    ['a person', person()],
    ['a helper', helper()],
  ] as const;

  it.each(callers)('%s is refused an input that does not fit, and nothing runs', async (_who, caller) => {
    const world = await openWorld();
    for (const [i, input] of [{ title: 7, start: true }, { title: 'x', start: true, hue: 'red' }, null].entries())
      expect(await world.bus.run(caller, 'tasks.create', input, `bad-${i}`)).toMatchObject({
        kind: 'failed',
        error: { code: 'BAD_INPUT' },
      });
    expect((await holds(world.land, WS)).platform).toEqual([]);
  });

  it.each(callers)('%s without the right is refused, and hears no inside details', async (_who, caller) => {
    const { land, bus } = await openWorld();
    land.access.refused.add(caller.onBehalfOf);
    const answer = await bus.run(caller, 'tasks.create', { title: 'x', start: true }, 'no-right');
    expect(answer).toEqual({ kind: 'failed', error: { code: 'NOT_ALLOWED' } });
    expect(await bus.run(caller, 'mail.send', MAIL, 'no-right-2')).toMatchObject({ kind: 'failed' });
    expect(land.approvals.rows(WS)).toEqual([]);
    expect((await holds(land, WS)).platform).toEqual([]);
  });

  it("asks for the command's own right, such as add_tools", async () => {
    const set: string[] = [];
    const { bus } = await openWorld({ more: [toolsPage(set)] });
    const turnOn = (role: Caller['role']) => bus.run(person({ role }), 'blocks.set_on', { id: 'docs', on: true }, role);
    expect(await turnOn('member')).toMatchObject({ kind: 'failed', error: { code: 'NOT_ALLOWED' } });
    expect(set).toEqual([]);
    expect(await turnOn('admin')).toMatchObject({ kind: 'done' });
    expect(set).toEqual(['docs']);
  });

  it('a command that only a person may use is refused to a helper, and never offered to a model', async () => {
    const world = await openWorld();
    await fill(world, 'Lantern');
    const input = { taskId: 'task-1', usd: 5 };
    expect(await world.bus.run(helper(), 'tasks.set_cap', input, 'cap-1')).toMatchObject({ kind: 'failed' });
    expect(await world.bus.run(person(), 'tasks.set_cap', input, 'cap-2')).toMatchObject({ kind: 'done' });
    const offered = (await world.host.tools(WS)).map(({ id }) => id);
    expect(offered).toContain('tasks.create');
    expect(offered).not.toContain('tasks.set_cap');
  });

  it('a command that nobody has gives NOT_FOUND', async () => {
    const { bus } = await openWorld();
    expect(await bus.run(person(), 'tasks.fly', {}, 'k')).toMatchObject({
      kind: 'failed',
      error: { code: 'NOT_FOUND' },
    });
  });

  it("lists each command as the shared list has it, and 'commands.undo' with them", async () => {
    const { bus, blocks } = await openWorld();
    const ids = [...blocks.flatMap(({ commands }) => commands.map(({ id }) => id)), 'commands.undo'].sort();
    const listed = [...bus.list()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
    expect(listed.map(({ id }) => id).sort()).toEqual(ids);
    for (const { id, risk, usedBy, right } of listed)
      expect({ risk, usedBy, right }).toEqual(COMMANDS[id as CommandId]);
  });
});

describe('BLK-2, a key is used once', () => {
  const ON = { id: 'docs', on: true };

  it('the same key runs it once and gives the first answer again, also at the same moment and after a restart', async () => {
    const [land, set] = [makeLand(), [] as string[]];
    const { bus } = await openWorld({ land, more: [toolsPage(set)] });
    const press = (on = bus) => on.run(person(), 'blocks.set_on', ON, 'one-key');
    const [first, ...rest] = await Promise.all([press(), press(), press()]);
    expect(first).toMatchObject({ kind: 'done' });
    const later = await press((await openWorld({ land, more: [toolsPage(set)] })).bus);
    for (const answer of [...rest, later]) expect(answer).toEqual(first);
    expect(set).toEqual(['docs']);
  });

  it('the same key with another input gives KEY_REUSED', async () => {
    const set: string[] = [];
    const { bus } = await openWorld({ more: [toolsPage(set)] });
    await bus.run(person(), 'blocks.set_on', ON, 'one-key');
    expect(await bus.run(person(), 'blocks.set_on', { ...ON, id: 'mail' }, 'one-key')).toMatchObject({
      kind: 'failed',
      error: { code: 'KEY_REUSED' },
    });
    expect(set).toEqual(['docs']);
  });
});
