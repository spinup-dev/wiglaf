// WIR-1, the part about coming back: what a device gets when it says where it was, and the answers to what it sent.
import { describe, expect, it } from 'vitest';
import type { TaskId } from '../../../packages/protocol/src/index.ts';
import type { Actor, News } from './actor.ts';
import type { Device } from './device.ts';
import { writePiece } from './long-answer.ts';
import { AGENT, ARJUN, CHANNEL, World } from './world.ts';

const task = (n: number): News => ({ type: 'task_updated', taskId: `task-${n}` as TaskId, status: 'working' });
const many = (actor: Actor, count: number): void => {
  for (let n = 1; n <= count; n += 1) actor.happens(task(n));
};
const seqsOf = (device: Device): number[] => device.events.map(({ seq }) => seq);
const expectText = (device: Device, text: string): void => {
  expect(device.textOf()).toBe(text);
  expect(device.faults).toEqual([]);
};

export const comingBack = (): void => {
  describe('WIR-1, coming back', () => {
    it('gives what was missed, in order, then one snapshot, then the live flow', async () => {
      const world = new World();
      const actor = world.actor();
      many(actor, 9);
      actor.forgets(7);
      actor.writes('Three places ');
      actor.thinks('Which of them has parking?');
      const device = await world.open({ lastSeq: 4 });
      actor.writes('have room.');
      actor.happens(task(10));
      await world.quiet();

      const [hello, ...rest] = device.heard;
      expect(hello).toEqual({ type: 'hello', protocol: 1, seq: 9 });
      expect(rest.slice(0, 4)).toEqual(actor.rows.filter(({ seq }) => seq > 4 && seq <= 9));
      const done = { type: 'replay_done', seq: 9 };
      const snapshot = {
        type: 'message_snapshot',
        messageId: 'message-1',
        body: [{ kind: 'text', text: 'Three places ' }],
        state: 'streaming',
      };
      expect([
        [done, snapshot],
        [snapshot, done],
      ]).toContainEqual(rest.slice(4, 6));
      expect(rest.slice(6).filter(({ type }) => type !== 'token_delta')).toEqual(actor.rows.slice(-1));
      expectText(device, 'Three places have room.');
    });

    it('gives nothing but hello before it was asked, and no snapshot when nothing is being written', async () => {
      const world = new World();
      const actor = world.actor();
      many(actor, 3);
      const device = await world.open({ isSilent: true, lastSeq: 1 });
      actor.happens(task(4));
      actor.writes('Glasshouse ');
      actor.finishes();
      await world.quiet();
      expect(device.types()).toEqual(['hello']);
      device.resumes();
      await world.quiet();
      expect(seqsOf(device)).toEqual([2, 3, 4, 5]);
      expect(device.types().slice(-1)).toEqual(['replay_done']);
      expect(device.types()).not.toContain('message_snapshot');
    });

    it('replays 500 events, and not one more: then the screen is read again, once, and the line goes on', async () => {
      const world = new World();
      const actor = world.actor();
      many(actor, 501);
      const near = await world.open({ lastSeq: 1 });
      const far = await world.open({ lastSeq: 0 });
      expect(seqsOf(near)).toEqual(Array.from({ length: 500 }, (_, i) => i + 2));
      expect(near.types()).not.toContain('reload_needed');
      expect(far.all('reload_needed')).toHaveLength(1);
      expect(far.events).toEqual([]);

      actor.happens(task(502));
      actor.writes('Still ');
      await world.quiet();
      for (const device of [near, far]) expect(seqsOf(device).at(-1)).toBe(502);
      expect(far.events).toHaveLength(1);
      far.resumes();
      await world.settle();
      actor.happens(task(503));
      actor.writes('here.');
      await world.quiet();
      expect(seqsOf(far)).toEqual([502, 503]);
      for (const device of [near, far]) expectText(device, 'Still here.');
      expect(far.all('reload_needed')).toHaveLength(1);
    });

    it.each([0, 1])(
      'gives two tabs the same, each on its own line, also when tab %i loses its line',
      async (losing) => {
        const world = new World();
        const actor = world.actor();
        many(actor, 20);
        const tabs = [await world.open({ lastSeq: 5 }), await world.open({ lastSeq: 5 })];
        const write = async (from: number, until: number): Promise<void> => {
          for (let n = from; n < until; n += 1) writePiece(actor, n);
          await world.advance(20);
        };
        await write(0, 20);
        tabs[losing]?.line.cut();
        await write(20, 35);
        tabs[losing]?.comesBack();
        await write(35, 60);
        await world.quiet();
        for (const tab of tabs) {
          expect(tab.events).toEqual(actor.rows.slice(5));
          expectText(tab, actor.textOf());
          expect(tab.all('hello')).toHaveLength(1);
          expect(tab.all('replay_done')).toHaveLength(1);
        }
      },
    );

    it('asked twice for the same place on one line: what comes next comes once', async () => {
      const world = new World();
      const actor = world.actor();
      many(actor, 6);
      actor.writes('Three ');
      const device = await world.open({ isSilent: true, lastSeq: 2 });
      device.resumes(2);
      device.resumes(2);
      await world.settle();
      expect([...new Set(seqsOf(device))]).toEqual([3, 4, 5, 6]);
      expect(device.types()).toContain('replay_done');
      const before = device.heard.length;
      actor.happens(task(7));
      actor.writes('places');
      await world.quiet();
      expect(seqsOf(device).filter((seq) => seq === 7)).toEqual([7]);
      expect(device.heard.slice(before).filter(({ type }) => type === 'replay_done')).toEqual([]);
      expectText(device, 'Three places');
    });

    it('asked later for an older place on the same line: everything after it comes again, in order', async () => {
      const world = new World();
      const actor = world.actor();
      many(actor, 6);
      actor.writes('Three ');
      const device = await world.open({ lastSeq: 2 });
      device.goesBackTo(4);
      await world.settle();
      actor.happens(task(7));
      actor.writes('places');
      await world.quiet();
      expect(device.faults).toEqual([]);
      expect(seqsOf(device)).toEqual([3, 4, 5, 6, 7]);
      expectText(device, 'Three places');
    });
  });
};
export const answers = (): void => {
  describe('WIR-1, an answer to what a device sent', () => {
    it.each(['before', 'after'] as const)('comes once, also when it asked right %s the resume', async (when) => {
      const world = new World();
      const actor = world.actor();
      many(actor, 3);
      const held = actor.holdReads('before');
      const device = await world.open({ isSilent: true, lastSeq: 0 });
      if (when === 'after') device.resumes();
      device.line.say({ type: 'run_command', command: 'tasks.list', input: { limit: 5 }, idempotencyKey: 'key-1' });
      if (when === 'before') device.resumes();
      await world.settle();
      held.letGo();
      await world.quiet();
      expect(device.all('command_answer')).toEqual([
        {
          type: 'command_answer',
          idempotencyKey: 'key-1',
          answer: { kind: 'done', output: { commandId: 'tasks.list', input: { limit: 5 } } },
        },
      ]);
      expect(seqsOf(device)).toEqual([1, 2, 3]);
    });

    it('hears a device that speaks as soon as its socket is open', async () => {
      const world = new World();
      many(world.actor(), 3);
      let letIn = (): void => {};
      world.accessWaits = new Promise((resolve) => {
        letIn = resolve;
      });
      const device = world.opens({ isSilent: true, lastSeq: 1 });
      device.resumes();
      await world.settle();
      expect(device.heard).toEqual([]);
      letIn();
      await world.quiet();
      expect(device.faults).toEqual([]);
      expect(seqsOf(device)).toEqual([2, 3]);
    });

    it('comes for every message with a key, on the line that sent it, and without what is only for the log', async () => {
      const world = new World();
      const actor = world.actor(CHANNEL);
      actor.answers = (command) =>
        command.type === 'steer'
          ? { ok: false, error: { code: 'NOT_FOUND', detail: 'no turn-9 in agent-gala.sqlite' } }
          : { ok: true, value: { turnId: 'turn-1' } };
      const maya = await world.open({ to: CHANNEL });
      const arjun = await world.open({ to: CHANNEL, who: ARJUN });
      const sent = { type: 'send_turn', text: 'Find three places', idempotencyKey: 'key-1' };
      maya.line.say(sent);
      maya.line.say({ type: 'steer', to: { turnId: 'turn-9' }, text: 'Hurry', idempotencyKey: 'key-2' });
      await world.quiet();
      expect(actor.got.map(({ command }) => command)[0]).toEqual(sent);
      expect(actor.got[0]?.caller).toMatchObject({ onBehalfOf: 'user-maya', via: 'web' });
      expect(maya.all('command_answer')).toEqual([
        { type: 'command_answer', idempotencyKey: 'key-1', answer: { kind: 'done', output: { turnId: 'turn-1' } } },
        { type: 'command_answer', idempotencyKey: 'key-2', answer: { kind: 'failed', error: { code: 'NOT_FOUND' } } },
      ]);
      expect(arjun.types()).toEqual(['hello', 'replay_done']);
      expect(world.actor(AGENT).got).toEqual([]);
    });
  });
};
