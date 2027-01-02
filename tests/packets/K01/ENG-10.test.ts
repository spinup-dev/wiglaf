// ENG-10: a yes to a card without a turn runs that one act and nothing else. A card from a press, a workflow, an API key and another block:
// each runs once, with no model call before the act.
import { beforeEach, describe, expect, it } from 'vitest';
import type { ApprovalId, ClientCommand } from '../../../packages/protocol/src/index.ts';
import { addCard, BADGES } from './file.ts';
import { byPerson, DEV, MEERA, MEERAS_AGENT, resultsSince } from './outside.ts';
import { HOUR, holdTime, settle, until } from './power.ts';
import { World } from './world.ts';

const CARD = '01KE0000000000000000000CRD' as ApprovalId;
type Decide = Extract<ClientCommand, { type: 'decide_approval' }>;

/** A world with one card that waits. Its model wants to do more, whatever it's asked. */
const withCard = async (askedBy: { kind: string; id: string }) => {
  const world = new World();
  world.out.script = (request) =>
    resultsSince(request, '') < 3
      ? { calls: [{ name: 'web.read', args: { url: 'https://halls.example' } }] }
      : { text: 'Done.' };
  const { argsHash } = addCard(world.file, CARD, askedBy);
  const life = await world.wake();
  const decide = (more: Partial<Decide> = {}): Decide => {
    const yes = { type: 'decide_approval', approvalId: CARD, decision: 'approve', argsHash } as const;
    return { ...yes, ...world.key(), ...more };
  };
  return { world, life, decide };
};
const nothingHappened = async (world: World): Promise<void> => {
  await settle();
  expect(world.out.outbox).toEqual([]);
  expect(world.file.count('turns')).toBe(0);
  expect(world.out.asks).toEqual([]);
};
const PRESS = { kind: 'person', id: MEERA };

beforeEach(() => holdTime());

describe.each([
  ['a press', PRESS],
  ['a workflow', { kind: 'workflow', id: 'workflow-run-1' }],
  ['an API key', { kind: 'api', id: 'api-key-1' }],
  ['another block', { kind: 'block', id: 'records' }],
])('a card from %s', (_, askedBy) => {
  it('runs its one act, once, and no model is asked before it', async () => {
    const { world, life, decide } = await withCard(askedBy);
    expect(await life.send(decide())).toMatchObject({ ok: true });
    await until('the yes began a turn', () => world.file.count('turns') > 0);
    const turn = world.file.one<{ id: string }>('SELECT id FROM turns').id;
    expect(await world.ended(turn)).toMatchObject({ resumes_approval: CARD, outcome: 'done', person_id: MEERA });
    await settle();

    expect(world.out.outbox, 'the exact act of the card').toEqual([BADGES]);
    expect(world.out.order[0], 'nothing comes before the act').toBe('tool mail.send');
    expect(world.out.calls.map(({ tool, key }) => ({ tool, key }))).toEqual([{ tool: 'mail.send', key: CARD }]);
    expect(world.out.calls[0]?.caller.onBehalfOf).toBe(MEERA);
    const card = { id: CARD, status: 'approved', decided_by: MEERA, decided_on: 'web' };
    expect(world.file.rows('SELECT id, status, decided_by, decided_on FROM approvals')).toEqual([card]);

    // The same yes from the phone, a little later, and a restart.
    await life.send(decide(), byPerson(MEERA, { via: 'phone' }));
    await world.wake();
    await settle();
    expect(world.out.outbox).toHaveLength(1);
    expect(world.file.count('turns')).toBe(1);
  });
});

describe('without a yes that counts, nothing happens', () => {
  it('a no closes the card', async () => {
    const { world, life, decide } = await withCard(PRESS);
    expect(await life.send(decide({ decision: 'deny' }))).toMatchObject({ ok: true });
    expect(world.file.one('SELECT status, decided_by FROM approvals')).toEqual({ status: 'denied', decided_by: MEERA });
    await nothingHappened(world);
  });

  it('a yes to something else than the card shows is refused', async () => {
    const { world, life, decide } = await withCard(PRESS);
    const answer = await life.send(decide({ argsHash: '0'.repeat(64) }));
    expect(answer).toMatchObject({ ok: false, error: { code: 'APPROVAL_ARGS_MISMATCH' } });
    expect(world.file.one('SELECT status FROM approvals')).toEqual({ status: 'pending' });
    await nothingHappened(world);
  });

  it('a yes that comes too late is refused', async () => {
    const { world, life, decide } = await withCard(PRESS);
    world.file.set('UPDATE approvals SET created_at = ?, expires_at = ?', Date.now() - HOUR, Date.now() - 1);
    expect(await life.send(decide())).toMatchObject({ ok: false, error: { code: 'EXPIRED' } });
    await nothingHappened(world);
  });

  it('an agent never says yes, and neither does a colleague', async () => {
    const { world, life, decide } = await withCard(PRESS);
    const agent = byPerson(MEERA, { by: { kind: 'agent', id: MEERAS_AGENT }, via: 'turn' });
    expect(await life.send(decide(), agent)).toMatchObject({ ok: false });
    expect(await life.send(decide(), byPerson(DEV))).toMatchObject({ ok: false });
    expect(world.file.one('SELECT status FROM approvals')).toEqual({ status: 'pending' });
    await nothingHappened(world);
  });
});
