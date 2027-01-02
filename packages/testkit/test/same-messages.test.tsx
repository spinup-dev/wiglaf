// @vitest-environment happy-dom
// What becomes of what is sent, and of everything without a line: the same with the fake client as with the real one.
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Device } from '../../client/test/fakes.ts';
import type { Client, ClientCommand } from '../../protocol/src/index.ts';
import {
  bothClients,
  CARD,
  DONE,
  FIND,
  fateOf,
  nameOf,
  REMOVE,
  SET_DONE,
  TASK,
  yes,
} from './both-clients.tsx';

afterEach(cleanup);
describe.each(bothClients(() => new Device()))('%s', (_, open) => {
  const id = <T,>(text: string) => text as T;
  it('send: rejects with the error itself when a yes is refused, and takes one yes once', async () => {
    const { client, rest, went } = await open();
    const fates = [{ ...yes, argsHash: '0'.repeat(64) }, yes, yes].map((message) => fateOf(client.send(message)));
    await rest();
    expect(fates.map(({ is }) => is)).toEqual([
      { code: 'APPROVAL_ARGS_MISMATCH' },
      'there',
      { code: 'APPROVAL_ALREADY_DECIDED' },
    ]);
    expect(went()).toHaveLength(3);
  });

  it('send: tells nobody else of a yes that was refused', async () => {
    const { client, rest } = await open();
    const heard: string[] = [];
    client.on((event) => heard.push(event.type));
    fateOf(client.send({ ...yes, argsHash: '0'.repeat(64) }));
    await rest();
    expect(heard).not.toContain('error');
    expect(heard).not.toContain('approval_closed');
  });

  const MESSAGES = {
    waits: [
      { type: 'send_turn', text: 'send_turn' },
      { type: 'steer', to: { taskId: TASK }, text: 'Faster' },
      { type: 'answer_question', questionId: id('q'), answer: { option: 0 } },
      { type: 'change_screen', screenId: id('s'), sentence: 'Only the late ones' },
      { type: 'keep_screen', screenId: id('s'), kept: true },
      { type: 'pick_choice', screenId: id('s'), partId: 'p', itemId: 'i', option: 1 },
      { type: 'tick_item', screenId: id('s'), partId: 'p', itemId: 'i', done: true },
      { type: 'run_command', command: 'tasks.set_done', input: SET_DONE },
      { type: 'run_command', command: 'tasks.create', input: { title: 'Call Kiran', start: false } },
    ],
    refuses: [
      yes,
      { type: 'revise_approval', approvalId: CARD.id, args: {} },
      { type: 'reconcile', turnId: id('t'), resolution: 'it_happened' },
      { type: 'abort_turn', turnId: id('t') },
      { type: 'control_run', of: { taskId: TASK }, to: 'stop' },
      { type: 'pause_everything', what: 'helpers', paused: true },
      { type: 'open_screen', why: { kind: 'opened' }, on: 'web', width: 1280 },
      { type: 'undo_screen', screenId: id('s') },
      { type: 'take_control', handId: id('h') },
      { type: 'hand_back', takeoverId: id('o') },
      { type: 'run_command', command: 'library.remove', input: REMOVE },
      { type: 'run_command', command: 'models.add_key', input: {} },
      { type: 'hand_input', takeoverId: id('o'), n: 1, input: [] },
      { type: 'doc_update', artifactId: id('a'), update: '' },
    ],
  } satisfies Record<string, Parameters<Client['send']>[0][]>;

  it.each(MESSAGES.waits.map((message) => [nameOf(message as ClientCommand), message] as const))(
    'send: %s waits for the line, and then goes once',
    async (name, message) => {
      const { client, line, went, answer, rest } = await open();
      answer('tasks.create', DONE);
      await line('offline');
      const fate = fateOf(client.send(message));
      await rest();
      expect([fate.is, went()]).toEqual(['open', []]);
      await line('online');
      expect([fate.is, went()]).toEqual(['there', [name]]);
    },
  );

  it.each(MESSAGES.refuses.map((message) => [nameOf(message as ClientCommand), message] as const))(
    'send: %s is refused without a line, and never goes later',
    async (_name, message) => {
      const { client, line, went, rest } = await open();
      await line('offline');
      const fate = fateOf(client.send(message));
      await rest();
      expect(fate.is).toEqual({ code: 'PROVIDER_DOWN' });
      await line('online');
      expect(went()).toEqual([]);
    },
  );

  it('send: what waited goes in the order it was pressed', async () => {
    const { client, line, went } = await open();
    await line('offline');
    fateOf(client.send({ type: 'send_turn', text: 'one' }));
    fateOf(client.run('tasks.set_done', SET_DONE));
    fateOf(client.send({ type: 'send_turn', text: 'two' }));
    await line('online');
    expect(went()).toEqual(['one', 'tasks.set_done', 'two']);
  });

  it('read and run: fail as an answer without a line, and once nobody is signed in', async () => {
    const { client, line, rest } = await open();
    await line('offline');
    const failed = (code: string) => ({ kind: 'failed', error: { code } });
    const down = [client.read('contacts.find', FIND), client.run('library.remove', REMOVE)].map(fateOf);
    await rest();
    expect(down.map(({ is }) => is)).toEqual([failed('PROVIDER_DOWN'), failed('PROVIDER_DOWN')]);
    const waiting = fateOf(client.send({ type: 'send_turn', text: 'one' }));
    const out = fateOf(client.signOut());
    await rest();
    expect([waiting.is, out.is]).toEqual([{ code: 'NOT_SIGNED_IN' }, { code: 'PROVIDER_DOWN' }]);
    const gone = [client.read('contacts.find', FIND), client.run('tasks.set_done', SET_DONE), client.send(yes)];
    const fates = gone.map(fateOf);
    await rest();
    expect(fates.map(({ is }) => is)).toEqual([
      failed('NOT_SIGNED_IN'),
      failed('NOT_SIGNED_IN'),
      { code: 'NOT_SIGNED_IN' },
    ]);
  });
});
