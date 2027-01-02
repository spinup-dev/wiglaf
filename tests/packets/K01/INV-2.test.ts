// INV-2: the thinking loop runs in the agent, never in the computer. With the computer stopped, the agent answers and an approval still works.
import { beforeEach, expect, it } from 'vitest';
import type { ApprovalId } from '../../../packages/protocol/src/index.ts';
import { addCard, BADGES } from './file.ts';
import { MEERA, no, resultsSince } from './outside.ts';
import { holdTime, until } from './power.ts';
import { World } from './world.ts';

const CARD = '01KE0000000000000000000CRD' as ApprovalId;
/** The person's kept computer, which has stopped. Every door to a computer answers PROVIDER_DOWN (doors.ts). */
const withStoppedComputer = (): World => {
  const world = new World();
  const hand = { hand_id: 'hand-1', kept: 1, kind: 'sandbox_t2', provider: 'zeish', external_id: 'machine-1' };
  world.file.add('compute_handles', { ...hand, state: 'stopped', last_used_at: Date.now() });
  return world;
};

beforeEach(() => holdTime());

it('the agent answers, and no computer is asked for anything', async () => {
  const world = withStoppedComputer();
  expect(await world.hear(await world.wake(), 'Good morning')).toBe('Good morning.');
  expect(await world.hear(await world.wake(), 'And after a restart?')).toBe('Good morning.');
  expect(world.out.hands).toBe(0);
  expect(world.file.one('SELECT state FROM compute_handles')).toEqual({ state: 'stopped' });
});

it('an approval still works', async () => {
  const world = withStoppedComputer();
  const { argsHash } = addCard(world.file, CARD, { kind: 'person', id: MEERA });
  const life = await world.wake();
  const yes = { type: 'decide_approval', approvalId: CARD, decision: 'approve', argsHash } as const;
  expect(await life.send({ ...yes, ...world.key() })).toMatchObject({ ok: true });
  await until('the mail went out', () => world.out.outbox.length > 0 && world.nothingRuns());
  expect(world.out.outbox).toEqual([BADGES]);
  expect(world.out.hands).toBe(0);
});

it('the computer stops in the middle of its work: the model hears it, and answers', async () => {
  const world = withStoppedComputer();
  world.out.give({ name: 'code.run', risk: 'read', run: () => no('PROVIDER_DOWN') });
  world.out.script = (request) =>
    resultsSince(request, 'Run the tests')
      ? { text: 'The computer has stopped. Shall I start it again?' }
      : { calls: [{ name: 'code.run', args: { command: 'pnpm test' } }] };
  const life = await world.wake();
  const turn = await world.say(life, 'Run the tests');
  expect(await world.ended(turn)).toMatchObject({ outcome: 'done' });
  expect(world.answerOf(turn)).toBe('The computer has stopped. Shall I start it again?');
  expect(world.out.hands).toBe(0);
});
