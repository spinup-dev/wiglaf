// DAT-7: a message is never lost to clean-up. After the 30-day step-log clean-up, a 40-day-old chat shows every message, and search finds it.
// What stays of an old turn, and where the rest goes, stands over `step_events` in contracts/sqlite/agent.sql.
import { beforeEach, expect, it, vi } from 'vitest';
import { atEachCall } from './crash.ts';
import { ok, resultsSince, WS } from './outside.ts';
import { DAY, holdTime, MORNING } from './power.ts';
import { type Life, World } from './world.ts';

const KEY_STEPS = ['PolicyDecision', 'TurnCompleted', 'TurnStarted'];
const ON_THE_PAGE = 'It has 140 chairs';
const QUESTIONS = ['Is the glasshouse free?', 'How many chairs are there?', 'And what does it cost?'];

interface Step {
  seq: number;
  turn_id: string;
  kind: string;
  archive_key: string | null;
}
const steps = (world: World): Step[] =>
  world.file.rows<Step>('SELECT seq, turn_id, kind, archive_key FROM step_events ORDER BY seq');
const messages = (world: World): unknown[] => world.file.rows('SELECT * FROM messages ORDER BY n');

/** A chat of three turns 40 days ago, and one of 28 days ago. Each read a page, so each has steps of every kind. */
const oldChat = async (): Promise<{ world: World; life: Life; old: string[] }> => {
  holdTime(MORNING - 40 * DAY);
  const world = new World();
  world.out.give({ name: 'web.read', risk: 'read', run: () => ok({ text: ON_THE_PAGE }) });
  world.out.script = (request) =>
    resultsSince(request, '')
      ? { text: `Answer ${world.file.count('turns')} about the marigold hall.` }
      : { calls: [{ name: 'web.read', args: { url: 'https://halls.example' } }] };
  const then = await world.wake();
  for (const question of QUESTIONS) await world.hear(then, question);
  const old = world.file.rows<{ id: string }>('SELECT id FROM turns').map(({ id }) => id);
  vi.setSystemTime(MORNING - 28 * DAY);
  await world.hear(await world.wake(), 'Is it still free?');
  vi.setSystemTime(MORNING);
  return { world, life: await world.wake(), old };
};

/** Every step of an old turn that left the table can be read where archive_key says. */
const isTidy = (world: World, before: Step[], old: string[], when: string): void => {
  const now = steps(world);
  for (const turn of old) {
    const left = now.filter((step) => step.turn_id === turn);
    const had = before.filter((step) => step.turn_id === turn);
    const kept = had.filter((step) => KEY_STEPS.includes(step.kind));
    expect(
      left.map(({ seq, kind }) => ({ seq, kind })),
      when,
    ).toEqual(kept.map(({ seq, kind }) => ({ seq, kind })));
    const keys = [...new Set(left.flatMap((step) => step.archive_key ?? []))];
    expect(keys.length, `${when}: archive_key says where the rest is`).toBeGreaterThan(0);
    for (const key of keys) expect(key.startsWith(`${WS}/`), when).toBe(true);
    const archived = keys.map((key) => new TextDecoder().decode(world.out.files.get(key))).join('\n');
    for (const { kind } of had) if (!KEY_STEPS.includes(kind)) expect(archived, when).toContain(kind);
    expect(archived, when).toContain(ON_THE_PAGE);
  }
  const young = (all: Step[]): Step[] => all.filter((step) => !old.includes(step.turn_id));
  expect(young(now), `${when}: a turn of 28 days ago is whole`).toEqual(young(before));
};
const search = (world: World, word: string): number =>
  world.file.count('messages_fts f JOIN messages m ON m.n = f.rowid WHERE messages_fts MATCH ?', word);

beforeEach(() => holdTime());

it('a 40-day-old chat shows every message after the clean-up, and search finds it', async () => {
  const { world, life, old } = await oldChat();
  const before = { messages: messages(world), steps: steps(world) };
  expect(before.messages, 'four questions and four answers').toHaveLength(8);
  const kinds = new Set(before.steps.map((step) => step.kind));
  expect([...kinds]).toEqual(expect.arrayContaining([...KEY_STEPS, 'ModelResponse', 'ToolIntent', 'ToolResult']));

  expect(await life.engine.cleanUp()).toMatchObject({ ok: true });
  expect(messages(world)).toEqual(before.messages);
  expect(search(world, 'glasshouse'), 'what the person said').toBe(1);
  expect(search(world, 'marigold'), 'what the agent said').toBe(4);
  isTidy(world, before.steps, old, 'after the clean-up');

  expect(await life.engine.cleanUp()).toMatchObject({ ok: true });
  expect(messages(world), 'also after the next one').toEqual(before.messages);
  isTidy(world, before.steps, old, 'after the next clean-up');
});

it('the process dies at any moment of it: no message and no step is lost', async () => {
  await atEachCall({
    before: async () => {
      const { world, life, old } = await oldChat();
      return { world, life, what: { old, messages: messages(world), steps: steps(world) } };
    },
    act: ({ life }) => life.engine.cleanUp(),
    isDone: () => true,
    after: async ({ world, life, what, died }) => {
      expect(messages(world), died).toEqual(what.messages);
      expect(await life.engine.cleanUp(), died).toMatchObject({ ok: true });
      expect(messages(world), died).toEqual(what.messages);
      isTidy(world, what.steps, what.old, died);
    },
  });
}, 120_000);
