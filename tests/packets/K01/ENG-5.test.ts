// ENG-5: Stop works within 2 seconds, whatever is running: in text, in a slow tool and in a helper, each a fake that would go on for an hour.
// Each once with a fake that heeds the stop signal, and once with one that doesn't look at it. What is already done is kept.
import { beforeEach, describe, expect, it } from 'vitest';
import type { TaskId, TurnId } from '../../../packages/protocol/src/index.ts';
import { addTask } from './file.ts';
import { anHour, lastWords, resultsSince } from './outside.ts';
import { HOUR, holdTime, SECOND, settle, timeUntil, until } from './power.ts';
import { type Life, World } from './world.ts';

const ASK = 'Tell me about the halls';
const LONG = 'Once upon a time there was a hall. And this is THE REST of it.';
const WAYS = [
  ['heeds', true],
  ['ignores', false],
] as const;

const stop = async (world: World, life: Life, turnId: TurnId): Promise<void> => {
  const from = Date.now();
  const stopped = life.send({ type: 'abort_turn', turnId, ...world.key() });
  const took = await timeUntil(2 * SECOND, () => world.hasEnded(turnId));
  expect(took, 'how long it took to stop').toBeLessThanOrEqual(2 * SECOND);
  expect(await stopped).toMatchObject({ ok: true });
  const { outcome, completed_at } = world.turn(turnId);
  expect(outcome).toBe('aborted');
  expect(Number(completed_at) - from).toBeLessThanOrEqual(2 * SECOND);
  expect(world.events('turn_completed')).toMatchObject([{ turnId, outcome: 'aborted' }]);
};

/** The hour goes by, and what was stopped ends by itself. Nothing may come of it, and the chat goes on. */
const staysStopped = async (world: World, life: Life, turn: TurnId): Promise<void> => {
  const was = [world.turn(turn), world.answerOf(turn), world.out.asks.length, world.out.calls.length];
  await timeUntil(HOUR + 2 * SECOND, () => false);
  expect([world.turn(turn), world.answerOf(turn), world.out.asks.length, world.out.calls.length]).toEqual(was);
  expect(life.engine.writing()).toEqual([]);
  world.out.script = () => ({ text: 'Right here.' });
  expect(await world.hear(life, 'Are you there?')).toBe('Right here.');
};

beforeEach(() => holdTime());

describe.each(WAYS)('the fake %s the stop signal', (_, heeds) => {
  it('in text: what was written stays', async () => {
    const world = new World();
    world.out.modelHeedsStop = heeds;
    world.out.script = () => ({ text: LONG, forAnHour: true });
    const life = await world.wake();
    const turn = await world.say(life, ASK);
    const written = (): string => JSON.stringify(life.engine.writing());
    await until('the first half is being written', () => written().includes('Once upon a time'));
    expect(world.out.told.some((event) => event.type === 'token_delta' && event.turnId === turn)).toBe(true);

    await stop(world, life, turn);
    expect(world.out.asks[0]?.signal?.aborted, 'the model is told').toBe(true);
    const states = world.file.rows("SELECT state FROM messages WHERE author_kind = 'agent'");
    expect(states).toEqual([{ state: 'stopped' }]);
    expect(world.answerOf(turn)).toContain('Once upon a time');
    expect(world.answerOf(turn)).not.toContain('THE REST');
    await staysStopped(world, life, turn);
  });

  it('in a slow tool: what came before it stays', async () => {
    const world = new World();
    world.out.give({ name: 'halls.list', risk: 'read', run: (call) => anHour(call, heeds) });
    world.out.script = (request) =>
      resultsSince(request, ASK)
        ? { text: 'Let me look at the list too.', calls: [{ name: 'halls.list', args: {} }] }
        : { text: 'I read one page first.', calls: [{ name: 'web.read', args: { url: 'https://halls.example' } }] };
    const life = await world.wake();
    const turn = await world.say(life, ASK);
    await until('the slow tool is at work', () => world.out.callsOf('halls.list').length === 1);

    await stop(world, life, turn);
    expect(world.out.callsOf('halls.list')[0]?.signal.aborted, 'the tool is told').toBe(true);
    expect(world.answerOf(turn)).toContain('I read one page first.');
    const done = world.file.rows("SELECT status FROM step_events WHERE turn_id = ? AND kind = 'ToolResult'", turn);
    expect(done, 'the result of the page is kept').toContainEqual({ status: 'ok' });
    await staysStopped(world, life, turn);
  });

  it('in a helper: the helper stops too', async () => {
    const world = new World();
    world.out.modelHeedsStop = heeds;
    const startsScout = world.startsHelper('task-halls' as TaskId);
    world.out.script = (request) =>
      resultsSince(request, ASK) ? { text: LONG, forAnHour: true } : { calls: [startsScout] };
    const life = await world.wake();
    const turn = await world.say(life, ASK);
    await until('the helper is at work, and the chat waits for it', () => world.out.asks.length === 2);
    expect(world.file.rows('SELECT state FROM helper_runs')).toEqual([{ state: 'working' }]);

    await stop(world, life, turn);
    expect(world.file.rows('SELECT state FROM helper_runs')).toEqual([{ state: 'stopped' }]);
    await staysStopped(world, life, turn);
  });
});

it('a stop for one turn leaves the helper of an earlier one alone', async () => {
  const world = new World();
  addTask(world.file, 'task-old');
  const old = { id: 'run-old', helper_id: 'scout', task_id: 'task-old', job: 'Prices', state: 'working', cap_usd: 1 };
  world.file.add('helper_runs', old);
  world.out.script = (request) => ({ text: LONG, forAnHour: lastWords(request).includes(ASK) });
  const life = await world.wake();
  const turn = await world.say(life, ASK);
  await until('the text is being written', () => world.out.asks.length === 1);
  await settle();

  await stop(world, life, turn);
  expect(world.file.rows('SELECT state FROM helper_runs')).toEqual([{ state: 'working' }]);
});
