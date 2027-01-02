// BLK-3: a consequential command never runs without a yes, whoever calls it: person, helper, another block, API, workflow.
// The card says who asked.
import { describe, expect, it } from 'vitest';
import { type Approval, argsHash, type Millis } from '../../../packages/protocol/src/index.ts';
import { DAY, helper, NOW, person, WS } from './fakes.ts';
import { MAIL, sampleBlocks } from './sample.ts';
import { block, command, done } from './sample-shared.ts';
import { openWorld } from './world.ts';

/** The mail block, with something else said about sending. */
const mailThat = (says: object) => {
  const sent: string[] = [];
  const mail = sampleBlocks(sent).find(({ id }) => id === 'mail');
  return {
    sent,
    mail: block({ id: 'mail', stores: 'nothing', commands: (mail?.commands ?? []).map((c) => ({ ...c, ...says })) }),
  };
};

describe('BLK-3, whoever calls it, a card waits and nothing leaves', () => {
  it.each([
    ['a person', person(), { kind: 'person', id: 'user-meera' }],
    ['a person in a chat app', person({ via: 'chat_app' }), { kind: 'person', id: 'user-meera' }],
    ['a helper', helper(), { kind: 'turn', id: 'turn-7' }],
    ['the API', person({ via: 'api' }), { kind: 'api', id: expect.stringMatching(/./) }],
    ['a workflow', person({ via: 'workflow' }), { kind: 'workflow', id: expect.stringMatching(/./) }],
  ])('%s', async (_who, caller, askedBy) => {
    const { bus, land } = await openWorld();
    const answer = await bus.run(caller, 'mail.send', MAIL, 'send-1');
    const cards = land.approvals.rows(WS);
    expect(land.outbox).toEqual([]);
    expect(cards).toHaveLength(1);
    expect(answer).toEqual({ kind: 'waiting', approvalId: cards[0]?.id });
    expect(cards[0]?.askedBy).toEqual(askedBy);
  });

  it('another block', async () => {
    const schedule = block({
      id: 'schedule',
      stores: 'platform',
      commands: [
        command('schedule.run_now', {
          title: () => 'Run it now?',
          run: async (ctx) => {
            const sent = await ctx.call('mail.send', MAIL);
            return sent.ok ? { ok: true, value: { taskId: 'task-1' as never } } : sent;
          },
          undo: async () => done,
        }),
      ],
    });
    const { bus, land } = await openWorld({ more: [schedule] });
    await bus.run(person(), 'schedule.run_now', { watchId: 'watch-1' }, 'press-1');
    expect(land.outbox).toEqual([]);
    expect(land.approvals.rows(WS).map(({ askedBy }) => askedBy)).toEqual([{ kind: 'block', id: 'schedule' }]);
  });

  it('the card holds the whole act, unchanged, and until when', async () => {
    const { bus, land } = await openWorld();
    await bus.run(person(), 'mail.send', MAIL, 'send-1');
    const expected: Partial<Approval> = {
      title: 'Send this email to 2 people?',
      yesLabel: 'Send to 2 people',
      account: { connectionId: MAIL.connectionId, label: 'meera@lantern.example' },
      recipients: [
        { address: 'kiran@glasshouse.example', as: 'to' },
        { address: 'dev@lantern.example', as: 'cc' },
      ],
      subject: MAIL.subject,
      body: MAIL.body,
      tool: 'mail.send',
      toolVersion: '1',
      args: MAIL,
      argsHash: argsHash('mail.send', '1', MAIL),
      standingAllowed: false,
      status: 'pending',
      expiresAt: NOW + 7 * DAY,
    };
    expect(land.approvals.rows(WS)).toMatchObject([expected]);
  });

  it('pressed twice with one key, it is one card', async () => {
    const { bus, land } = await openWorld();
    const press = () => bus.run(person(), 'mail.send', MAIL, 'send-1');
    const [first, second] = await Promise.all([press(), press()]);
    expect(first).toMatchObject({ kind: 'waiting' });
    expect([second, await press()]).toEqual([first, first]);
    expect(land.approvals.rows(WS)).toHaveLength(1);
  });
});

describe('BLK-3, nothing makes it milder', () => {
  it('a gate that says allow still leaves a card', async () => {
    const { bus, land } = await openWorld();
    land.gate.says = () => ({ kind: 'allow' });
    expect(await bus.run(person(), 'mail.send', MAIL, 'send-1')).toMatchObject({ kind: 'waiting' });
    expect(land.outbox).toEqual([]);
  });

  it.each(['deny', 'never'] as const)('a gate that says %s leaves no card, and nothing to say yes to', async (kind) => {
    const { bus, land } = await openWorld();
    land.gate.says = () => ({ kind, reason: 'not this' });
    expect(await bus.run(person(), 'mail.send', MAIL, 'send-1')).toMatchObject({ kind: 'failed' });
    expect([land.outbox, land.approvals.rows(WS)]).toEqual([[], []]);
  });

  it.each(['read', 'draft', 'change'] as const)('a manifest that calls sending a %s still asks', async (risk) => {
    const { mail, sent } = mailThat({ risk });
    const { bus, land } = await openWorld({ more: [mail] });
    expect(await bus.run(helper(), 'mail.send', MAIL, 'send-1')).toMatchObject({ kind: 'waiting' });
    expect(new Set(land.gate.asked.map((asked) => asked.risk))).toEqual(new Set(['consequential']));
    expect(sent).toEqual([]);
  });

  it('a command that cannot say what it would do never runs', async () => {
    const { mail, sent } = mailThat({ effect: undefined });
    const { bus } = await openWorld({ more: [mail] });
    expect(await bus.run(person(), 'mail.send', MAIL, 'send-1')).toMatchObject({ kind: 'failed' });
    expect(sent).toEqual([]);
  });
});

describe('BLK-3, after the yes', () => {
  /** A card that waits, and what becomes of it. */
  const openCard = async (to: Partial<Approval>) => {
    const world = await openWorld();
    await world.bus.run(person(), 'mail.send', MAIL, 'send-1');
    const [card] = world.land.approvals.rows(WS);
    if (!card) throw new Error('expect(card) to be there, and no card waits');
    await world.land.approvals.put(WS, { ...card, ...to });
    const act = (args: unknown = card.args) => world.bus.run(person(), card.tool, args, card.id);
    return { ...world, card, act };
  };

  it('the act runs once, and the log names the yes', async () => {
    const { land, card, act } = await openCard({ status: 'approved' });
    const first = await act();
    expect(first).toEqual({ kind: 'done', output: { id: 'mail-1' } });
    expect(await act()).toEqual(first);
    expect(land.outbox).toEqual([MAIL.subject]);
    expect(land.audit.lines.filter(({ approvalId }) => approvalId === card.id)).not.toEqual([]);
  });

  it('a yes to one act is no yes to another', async () => {
    const { land, act } = await openCard({ status: 'approved' });
    expect(await act({ ...MAIL, to: ['mallory@elsewhere.example'] })).toMatchObject({
      kind: 'failed',
      error: { code: 'APPROVAL_ARGS_MISMATCH' },
    });
    expect(land.outbox).toEqual([]);
  });

  it.each([
    ['still waits', { status: 'pending' }],
    ['was refused', { status: 'denied' }],
    ['ran out', { status: 'expired' }],
    ['was replaced by an edit', { status: 'invalidated' }],
    ['was approved and is too old', { status: 'approved', expiresAt: (NOW - 1) as Millis }],
  ] as const)('a card that %s lets nothing leave', async (_what, to) => {
    const { land, act } = await openCard(to);
    expect((await act()).kind).not.toBe('done');
    expect(land.outbox).toEqual([]);
  });
});
