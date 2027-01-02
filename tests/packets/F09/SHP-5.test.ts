// SHP-5: a call to another block goes through the policy gate. A block that calls another's `consequential` command gets
// NEEDS_YES with the approvalId, not a result.
import { describe, expect, it } from 'vitest';
import {
  argsHash,
  type BlockContext,
  type InputOf,
  type Result,
  type WatchId,
} from '../../../packages/protocol/src/index.ts';
import { person, WS } from './fakes.ts';
import { MAIL } from './sample.ts';
import { block, command, done } from './sample-shared.ts';
import { fill, openWorld } from './world.ts';

/** A schedule that calls other blocks when it's run now. `got` is what it was told. */
const openCaller = async (calls: (ctx: BlockContext) => Promise<Result<unknown>>) => {
  const got: Result<unknown>[] = [];
  const schedule = block({
    id: 'schedule',
    stores: 'platform',
    commands: [
      command('schedule.run_now', {
        title: () => 'Run it now?',
        run: async (ctx) => {
          const answer = await calls(ctx);
          got.push(answer);
          return answer.ok ? { ok: true, value: { taskId: 'task-1' as never } } : answer;
        },
        undo: async () => done,
      }),
    ],
  });
  const world = await openWorld({ more: [schedule] });
  const input: InputOf<'schedule.run_now'> = { watchId: 'watch-1' as WatchId };
  return { ...world, got, press: (key: string) => world.bus.run(person(), 'schedule.run_now', input, key) };
};

describe('SHP-5, a block that calls another', () => {
  it("gets NEEDS_YES with the card's id for a consequential command, and no result", async () => {
    const { land, got, press } = await openCaller((ctx) => ctx.call('mail.send', MAIL));
    const answer = await press('press-1');

    expect(land.outbox).toEqual([]);
    const [card, ...others] = land.approvals.rows(WS);
    expect(others).toEqual([]);
    expect(card).toMatchObject({ tool: 'mail.send', status: 'pending', askedBy: { kind: 'block', id: 'schedule' } });
    expect(got).toMatchObject([{ ok: false, error: { code: 'NEEDS_YES', approvalId: card?.id } }]);
    // The person who pressed hears of the same card.
    expect(answer).toEqual({ kind: 'waiting', approvalId: card?.id });
  });

  it('is seen by the gate with the act itself, its risk, its effect and its hash', async () => {
    const { land, press } = await openCaller((ctx) => ctx.call('mail.send', MAIL));
    await press('press-1');
    expect(land.gate.asked.filter(({ tool }) => tool === 'mail.send')).toMatchObject([
      {
        risk: 'consequential',
        args: MAIL,
        argsHash: argsHash('mail.send', '1', MAIL),
        effect: { yesLabel: 'Send to 2 people' },
      },
    ]);
  });

  it('gets the result when the gate lets it go, and the log has the call', async () => {
    const { land, got, press } = await openCaller((ctx) => ctx.call('tasks.create', { title: 'Book it', start: true }));
    expect(await press('press-1')).toMatchObject({ kind: 'done' });
    expect(got).toMatchObject([{ ok: true, value: { title: 'Book it' } }]);
    expect(land.gate.asked.map(({ tool }) => tool)).toContain('tasks.create');
    expect(land.audit.lines.map(({ action }) => action)).toContain('tasks.create');
  });

  it.each(['deny', 'never'] as const)('gets no result when the gate says %s, and nothing ran', async (kind) => {
    const { land, got, press } = await openCaller((ctx) => ctx.call('tasks.create', { title: 'Book it', start: true }));
    land.gate.says = ({ tool }) => (tool === 'tasks.create' ? { kind, reason: 'not this one' } : { kind: 'allow' });
    expect(await press('press-1')).toMatchObject({ kind: 'failed' });
    expect(got).toMatchObject([{ ok: false }]);
    expect(await land.stores.platform.all(WS)).toEqual([]);
  });
});

describe("SHP-5, there's no way round the gate", () => {
  /** Opens the sample with a block that looks at its own context when its one command runs. */
  const seenBy = async (stores: 'files' | 'base' | 'nothing' | 'platform') => {
    let seen: BlockContext | undefined;
    const looker = block({
      id: 'brief',
      stores,
      commands: [
        command('brief.get', {
          title: () => 'Look',
          run: async (ctx) => {
            seen = ctx;
            return { ok: true, value: null };
          },
        }),
      ],
    });
    const world = await openWorld({ more: [looker] });
    await fill(world, 'Lantern');
    expect(await world.bus.run(person(), 'brief.get', {}, 'look')).toEqual({ kind: 'done', output: null });
    return seen;
  };

  it.each(['files', 'base', 'nothing'] as const)(
    'a block that stores %s gets no table of the platform',
    async (stores) => {
      const ctx = await seenBy(stores);
      expect([ctx?.work, ctx?.shared, ctx?.doors]).toEqual([undefined, undefined, undefined]);
    },
  );

  it('a block that stores platform gets them', async () => {
    const ctx = await seenBy('platform');
    expect((await ctx?.work?.tasks.list())?.rows).toHaveLength(1);
    expect(ctx?.shared).toBeDefined();
    expect(ctx?.doors).toBeDefined();
  });
});
