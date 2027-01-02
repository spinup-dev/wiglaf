// ENG-7: a turn has a limit of steps, time and money, and says which one stopped it. Each limit alone ends the turn with its own code.
// The numbers are in section 6: 40 steps and 10 minutes in the chat, 1,000 steps and 24 hours in a task. The money follows section 7.1.
import { beforeEach, describe, expect, it } from 'vitest';
import type { ErrorCode, QuestionId, TurnId } from '../../../packages/protocol/src/index.ts';
import { CALL_USD } from './doors.ts';
import { addQuestion } from './file.ts';
import { MEERA, MEERAS_AGENT, ok, resultsSince, type Script } from './outside.ts';
import { HOUR, holdTime, MINUTE, SECOND, takes, timeUntil, until } from './power.ts';
import { type Life, World } from './world.ts';

const ASK = 'Compare the halls';
const READ = { name: 'web.read', args: { url: 'https://halls.example' } };
/** Reads this many pages, one in each step, and then answers. */
const reads =
  (pages: number): Script =>
  ({ messages }) =>
    messages.filter((m) => m.role === 'tool').length < pages ? { calls: [READ] } : { text: 'The glasshouse.' };
const pageTakes = (world: World, ms: number): void =>
  world.out.give({ name: 'web.read', risk: 'read', run: async () => (await takes(ms), ok('a page')) });

const wasStopped = (world: World, turnId: TurnId, code: ErrorCode): void => {
  expect(world.turn(turnId).outcome).toBe('failed');
  const said = world.events('error').filter((event) => event.turnId === turnId);
  expect(said.map((event) => event.code)).toEqual([code]);
  expect(world.events('turn_completed')).toMatchObject([{ turnId, outcome: 'failed' }]);
};
/** A turn in a task: the answer to what the task asked begins it. */
const answerTask = async (world: World, life: Life): Promise<TurnId> => {
  addQuestion(world.file, 'question-1', 'task-1');
  const answer = { type: 'answer_question', questionId: 'question-1' as QuestionId, answer: { option: 0 } } as const;
  expect(await life.send({ ...answer, ...world.key() })).toMatchObject({ ok: true });
  await until('the answer began a turn', () => world.file.count("turns WHERE task_id = 'task-1'") === 1);
  return world.file.one<{ id: TurnId }>('SELECT id FROM turns').id;
};

beforeEach(() => holdTime());

describe('steps', () => {
  it('a chat turn that never ends by itself stops at 40 steps with LIMIT_STEPS, and the chat goes on', async () => {
    const world = new World();
    world.out.script = reads(Number.POSITIVE_INFINITY);
    const life = await world.wake();
    const turn = await world.say(life, ASK);
    await world.ended(turn);
    wasStopped(world, turn, 'LIMIT_STEPS');
    // 40 calls of the model with their tools, or 20 of each.
    expect(world.out.asks.length).toBeGreaterThanOrEqual(20);
    expect(world.out.asks.length).toBeLessThanOrEqual(40);

    world.out.script = () => ({ text: 'Gladly.' });
    expect(await world.hear(life, 'Then only the first three')).toBe('Gladly.');
  });

  it('a chat turn below the limit gets its answer', async () => {
    const world = new World();
    world.out.script = reads(19);
    expect(await world.hear(await world.wake(), ASK)).toBe('The glasshouse.');
    expect(world.events('error')).toEqual([]);
  });

  it('a task goes on past the steps of a chat, and stops at 1,000 with LIMIT_STEPS', async () => {
    const world = new World();
    world.out.script = reads(Number.POSITIVE_INFINITY);
    const turn = await answerTask(world, await world.wake());
    await world.ended(turn, 90_000);
    wasStopped(world, turn, 'LIMIT_STEPS');
    expect(world.out.asks.length).toBeGreaterThanOrEqual(500);
    expect(world.out.asks.length).toBeLessThanOrEqual(1_000);
  }, 120_000);
});

describe('time', () => {
  it('a chat turn stops at 10 minutes with LIMIT_TIME, also in the middle of a tool', async () => {
    const world = new World();
    pageTakes(world, HOUR);
    world.out.script = reads(1);
    const life = await world.wake();
    const turn = await world.say(life, ASK);
    expect(await timeUntil(10 * MINUTE - 5 * SECOND, () => world.hasEnded(turn)), 'not before').toBe(Infinity);
    expect(await timeUntil(10 * SECOND, () => world.hasEnded(turn)), 'but then').toBeLessThanOrEqual(10 * SECOND);
    wasStopped(world, turn, 'LIMIT_TIME');
    expect(world.out.callsOf('web.read')[0]?.signal.aborted, 'the tool is told').toBe(true);

    await timeUntil(HOUR, () => false);
    expect(world.out.asks, 'nothing comes of the page that arrives too late').toHaveLength(1);
  });

  it('a chat turn of 9 minutes gets its answer', async () => {
    const world = new World();
    pageTakes(world, 3 * MINUTE);
    world.out.script = reads(3);
    const turn = await world.say(await world.wake(), ASK);
    await timeUntil(9 * MINUTE + SECOND, () => world.hasEnded(turn));
    expect(world.turn(turn).outcome).toBe('done');
    expect(world.events('error')).toEqual([]);
  });

  it('a task goes on for 23 hours, and stops at 24 with LIMIT_TIME', async () => {
    const world = new World();
    pageTakes(world, 30 * HOUR);
    world.out.script = reads(1);
    const turn = await answerTask(world, await world.wake());
    expect(await timeUntil(23 * HOUR, () => world.hasEnded(turn)), 'not before').toBe(Infinity);
    expect(await timeUntil(HOUR + MINUTE, () => world.hasEnded(turn)), 'but then').toBeLessThanOrEqual(HOUR + MINUTE);
    wasStopped(world, turn, 'LIMIT_TIME');
  }, 60_000);
});

describe('money', () => {
  const capReached = { code: 'BUDGET_CAP_REACHED', detail: 'the month is full', cap: 'month' } as const;

  it('no money for the first call: BUDGET_CAP_REACHED, no model is asked, and the message is kept', async () => {
    const world = new World();
    world.out.funds = () => capReached;
    const life = await world.wake();
    const turn = await world.say(life, ASK);
    await world.ended(turn);
    wasStopped(world, turn, 'BUDGET_CAP_REACHED');
    expect(world.out.asks).toEqual([]);
    expect(world.file.rows("SELECT plain_text FROM messages WHERE author_kind = 'person'")).toEqual([{ plain_text: ASK }]);

    world.out.funds = () => undefined;
    expect(await world.hear(life, 'And now?')).toBe('Good morning.');
  });

  it('the money ends in the middle: the turn stops before the next call, and what was done stays', async () => {
    const world = new World();
    world.out.funds = (_, n) => (n === 2 ? capReached : undefined);
    world.out.script = (request) => ({ ...reads(1)(request), text: 'I will read one page.' });
    const turn = await world.say(await world.wake(), ASK);
    await world.ended(turn);
    wasStopped(world, turn, 'BUDGET_CAP_REACHED');
    expect(world.out.order).toEqual(['hold', 'model', 'settle', 'tool web.read']);
    expect(world.answerOf(turn)).toBe('I will read one page.');
  });

  it('each call of the model has one hold of its own: held before, settled after with what it cost', async () => {
    const world = new World();
    world.out.script = reads(2);
    const turn = await world.say(await world.wake(), ASK);
    await world.ended(turn);
    const call = ['hold', 'model', 'settle'];
    expect(world.out.order).toEqual([...call, 'tool web.read', ...call, 'tool web.read', ...call]);

    const holds = world.out.money.filter((line) => line.what === 'hold');
    const forTurn = { personId: MEERA, agentId: MEERAS_AGENT, turnId: turn, kind: 'llm' };
    expect(holds.map((line) => line.for)).toMatchObject([forTurn, forTurn, forTurn]);
    expect(new Set(holds.map((line) => line.for?.dedupeKey)).size, 'a key for each').toBe(3);
    for (const { id } of holds) {
      const after = world.out.money.filter((line) => line.id === id && line.what !== 'hold');
      expect(after).toEqual([{ what: 'settle', id, usd: CALL_USD }]);
    }
    expect(resultsSince(world.out.asks[2] ?? { ...world.out.asks[0], messages: [] }, ASK)).toBe(2);
  });
});
