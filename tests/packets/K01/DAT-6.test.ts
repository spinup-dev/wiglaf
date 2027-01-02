// DAT-6: each actor updates its own SQLite when it wakes, once. A version 1 file is opened with version 3 code twice. The data is intact, and the
// change ran once.
import { beforeEach, expect, it } from 'vitest';
import type { Change } from './built.ts';
import { atEachCall } from './crash.ts';
import { AgentFile, addCard, addTask } from './file.ts';
import { MEERA } from './outside.ts';
import { HOUR, holdTime } from './power.ts';
import { World } from './world.ts';

/** Neither can run twice without leaving a trace: the first would fail, and the second would count each message again. */
const CHANGES: readonly Change[] = [
  {
    to: 2,
    run: async (db) => {
      await db.execute('CREATE TABLE counted (message_id TEXT NOT NULL, at INTEGER NOT NULL)');
      await db.execute('ALTER TABLE messages ADD COLUMN mood TEXT');
    },
  },
  {
    to: 3,
    run: async (db) => {
      await db.execute('INSERT INTO counted SELECT id, created_at FROM messages');
      await db.execute("UPDATE messages SET mood = 'calm'");
    },
  },
];
const TABLES = ['channels', 'turns', 'step_events', 'messages', 'tasks', 'approvals', 'memory_items'] as const;

/** A day's work in a version 1 file, with nothing under way. */
const oldFile = (world: World): void => {
  const { file } = world;
  const at = Date.now() - HOUR;
  const turn = { id: 'turn-1', channel_id: 'main', person_id: MEERA, state: 'completed', outcome: 'done' };
  file.add('turns', { ...turn, created_at: at, completed_at: at + 1 });
  file.add('step_events', { turn_id: 'turn-1', kind: 'TurnCompleted', payload_json: '{}', status: 'ok', created_at: at });
  const said = { channel_id: 'main', turn_id: 'turn-1', created_at: at, updated_at: at };
  const wrote = (id: string, author_kind: string, text: string): void => {
    const parts_json = JSON.stringify([{ kind: 'text', text }]);
    file.add('messages', { ...said, id, author_kind, author_id: 'someone', parts_json, plain_text: text });
  };
  wrote('message-1', 'person', 'Is the glasshouse free on Friday?');
  wrote('message-2', 'agent', 'Yes, until noon.');
  addTask(file, 'task-1', 'resolved');
  addCard(file, 'card-1', { kind: 'person', id: MEERA });
  const memory = { id: 'memory-1', scope: 'workspace', topic: 'Halls', content: 'Meera likes glass', is_guess: 0 };
  file.add('memory_items', { ...memory, source_ref: 'you_said_it', created_at: at, updated_at: at });
};
const inside = (world: World, table: string): unknown[] =>
  world.file.rows(`SELECT * FROM ${table} ORDER BY id`.replace('step_events ORDER BY id', 'step_events ORDER BY seq'));
const everything = (world: World): Record<string, unknown[]> =>
  Object.fromEntries(TABLES.map((table) => [table, inside(world, table)]));

const isVersion3 = (world: World, before: Record<string, unknown[]>, when: string): void => {
  expect(world.file.rows('SELECT * FROM schema_version'), when).toEqual([{ id: 1, version: 3 }]);
  const counted = world.file.rows('SELECT message_id FROM counted ORDER BY message_id');
  expect(counted, when).toEqual([{ message_id: 'message-1' }, { message_id: 'message-2' }]);
  const messages = before.messages?.map((row) => ({ ...(row as object), mood: 'calm' }));
  expect(everything(world), when).toEqual({ ...before, messages });
  const found = 'SELECT m.id FROM messages_fts f JOIN messages m ON m.n = f.rowid WHERE messages_fts MATCH ?';
  expect(world.file.rows(found, 'glasshouse'), when).toEqual([{ id: 'message-1' }]);
};

beforeEach(() => holdTime());

it('a version 1 file is opened with version 3 code twice: the data is intact, and each change ran once', async () => {
  const world = new World({ changes: CHANGES });
  oldFile(world);
  const before = everything(world);
  await world.wake();
  isVersion3(world, before, 'after the first time');
  const life = await world.wake();
  isVersion3(world, before, 'after the second time');
  expect(await world.hear(life, 'Good morning'), 'and the agent works').toBe('Good morning.');
});

it('a version 2 file only gets the third', async () => {
  const world = new World({ changes: CHANGES });
  oldFile(world);
  const before = everything(world);
  for (const sql of ['CREATE TABLE counted (message_id TEXT NOT NULL, at INTEGER NOT NULL)', 'ALTER TABLE messages ADD COLUMN mood TEXT'])
    world.file.set(sql);
  world.file.set('UPDATE schema_version SET version = 2');
  await world.wake();
  isVersion3(world, before, 'from version 2');
});

it('the process dies at any moment of it, and still each change ran once', async () => {
  await atEachCall({
    before: async () => {
      const world = new World({ changes: CHANGES });
      oldFile(world);
      const what = everything(world);
      // The first life is the one that wakes here, so the story begins before anybody has looked at the file.
      const life = await world.wake((power) => power.dieAtCall(1));
      return { world, life, what };
    },
    act: async () => {},
    isDone: () => true,
    after: async ({ world, what, died }) => isVersion3(world, what, died),
  });
});

it('an empty file gets every table of contracts/sqlite/agent.sql, and the agent works', async () => {
  const world = new World({ isEmpty: true });
  const life = await world.wake();
  const names = "SELECT type, name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name";
  expect(world.file.rows(names)).toEqual(expect.arrayContaining(new AgentFile().rows(names)));
  expect(world.file.count('schema_version')).toBe(1);
  expect(await world.hear(life, 'Good morning')).toBe('Good morning.');
});
