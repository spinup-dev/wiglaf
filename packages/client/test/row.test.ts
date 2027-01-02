// What the packet's own tests leave open about the line and the row: words whose writer has gone, a line that's dead, and a list with holes.
import { expect, it } from 'vitest';
import type { CommandAnswer, RunId, TaskId } from '../../protocol/src/index.ts';
import { Device, DONE, LANTERN, settle } from './fakes.ts';
import { DAY, everything, fateOf, fly, land, MINUTE, open, opened, refused, SECOND, textsOf, turn } from './visit.ts';

it('keeps what was refused after its tab had closed, until someone has seen it', async () => {
  const device = new Device();
  const first = await open(device);
  await fly(device);
  void first.send(turn('one'));
  void first.send(turn('two'));
  await settle();
  await first.close();
  device.server.answer = (message) =>
    message.type === 'send_turn' && message.text === 'one' ? refused('BUDGET_CAP_REACHED') : DONE;
  await land(device);
  const second = await open(device);
  await device.clock.pass(MINUTE);
  const left = [{ message: { text: 'one' }, refused: { code: 'BUDGET_CAP_REACHED' } }];
  expect(second.waiting()).toMatchObject(left);
  expect(textsOf(device)).toEqual(['one', 'two']);
  await second.close();
  const third = await open(device);
  await device.clock.pass(MINUTE);
  expect(third.waiting()).toMatchObject(left);
  expect(textsOf(device)).toEqual(['one', 'two']);
  third.forget(third.waiting()[0]?.key ?? '');
  await settle();
  expect(third.waiting()).toEqual([]);
  expect(everything(device)).not.toContain('out/');
});

it('does not send again after a week what may have been done, and shows it', async () => {
  const { device, client } = await opened();
  device.server.answer = () => 'lost';
  void client.send(turn('may be there')).catch(() => undefined);
  await settle();
  await client.close();
  await device.clock.pass(6 * DAY);
  device.server.answer = () => DONE;
  const before = device.server.heard.length;
  const next = await open(device);
  await device.clock.pass(MINUTE);
  expect(device.server.heard).toHaveLength(before);
  expect(next.waiting()).toMatchObject([{ message: { text: 'may be there' }, refused: { code: 'UNCLEAR_OUTCOME' } }]);
});

it('does not do an act minutes after it was pressed, when nobody knows whether it was done', async () => {
  const { device, client } = await opened();
  device.server.answer = () => 'lost';
  const share = client.run('files.share', { ref: 'item://docs/doc/1', with: 'anyone_with_the_link', may: 'see' });
  await settle();
  await fly(device);
  await device.clock.pass(2 * MINUTE);
  expect(await share).toEqual(refused('UNCLEAR_OUTCOME'));
  const before = device.server.heard.length;
  await land(device);
  expect(device.server.heard).toHaveLength(before);
});

it('never writes a key down: it fails without a line, as an act that leaves does', async () => {
  const { device, client } = await opened();
  const key = { provider: 'p', key: 'sk-secret', shared: false };
  void client.run('models.add_key', key);
  await settle();
  expect(everything(device)).not.toContain('sk-secret');
  await fly(device);
  expect(await client.run('models.add_key', key)).toEqual(refused('PROVIDER_DOWN'));
});

it('finds out that a line is dead, and sends again with the same key on a new one', async () => {
  const { device, client } = await opened();
  device.server.line.isMute = true;
  const fate = fateOf(client.send(turn('one')));
  await device.clock.pass(10 * SECOND);
  expect(device.server.lines).toHaveLength(1);
  await device.clock.pass(MINUTE);
  expect(fate.is).toBe('there');
  expect(device.server.lines.filter(({ isOpen }) => isOpen)).toHaveLength(1);
  expect(new Set(device.server.heard.map(({ idempotencyKey }) => idempotencyKey)).size).toBe(1);
});

it('waits for a slow answer as long as the line still speaks', async () => {
  const { device, client } = await opened();
  let answer: (answer: CommandAnswer) => void = () => undefined;
  device.server.answer = () => new Promise((resolve) => (answer = resolve));
  const fate = fateOf(client.send(turn('slow')));
  await device.clock.pass(10 * MINUTE);
  expect([fate.is, device.server.lines.length, device.server.heard.length]).toEqual([undefined, 1, 1]);
  answer(DONE);
  await settle();
  expect(fate.is).toBe('there');
});

it('looks whether the line still stands when the device gets another connection', async () => {
  const { device } = await opened();
  device.server.line.isMute = true;
  device.network.say(true);
  await device.clock.pass(MINUTE);
  expect(device.server.lines).toHaveLength(2);
});

it('tells a new line which windows are open', async () => {
  const { device, client } = await opened();
  const watch = (run: string, on: boolean) => client.send({ type: 'watch_run', runId: run as RunId, on });
  await watch('run-1', true);
  await watch('run-2', true);
  await watch('run-2', false);
  device.server.line.end();
  await device.clock.pass(MINUTE);
  expect(device.server.line.heard.filter(({ type }) => type === 'watch_run')).toEqual([
    { type: 'watch_run', runId: 'run-1', on: true },
  ]);
  await fly(device);
  await expect(watch('run-3', true)).resolves.toBeUndefined();
  await expect(client.send({ type: 'resume', lastSeq: 0 })).resolves.toBeUndefined();
});

it('starts over when the list of the actor was put back to an older one', async () => {
  const { device, client, events } = await opened();
  device.server.seq = 40;
  for (let seq = 1; seq <= 40; seq += 1)
    device.server.line.say({ type: 'reaction_changed', messageId: 'm', seq, at: 1 });
  device.server.seq = 12;
  device.server.line.end();
  await device.clock.pass(MINUTE);
  expect(device.server.line.heard[0]).toEqual({ type: 'resume', lastSeq: 12 });
  device.server.line.say({ type: 'reaction_changed', messageId: 'm', seq: 13, at: 1 });
  expect(events.filter(({ type }) => type === 'reload_needed')).toHaveLength(1);
  expect(events.at(-1)).toMatchObject({ seq: 13 });
  expect(client.connection().line).toBe('online');
});

it('takes a new line when a hole turns out to be too big', async () => {
  const { device, events } = await opened();
  const plain = device.server.resume;
  device.server.resume = (line, lastSeq) => {
    if (device.server.seq - lastSeq > 500) line.say({ type: 'reload_needed' });
    plain(line, lastSeq);
  };
  device.server.seq = 900;
  device.server.line.say({ type: 'reaction_changed', messageId: 'm', seq: 900, at: 1 });
  await device.clock.pass(MINUTE);
  expect(device.server.lines).toHaveLength(2);
  device.server.line.say({ type: 'reaction_changed', messageId: 'm', seq: 901, at: 1 });
  expect(events.filter(({ type }) => type === 'reload_needed')).toHaveLength(1);
  expect(events.at(-1)).toMatchObject({ seq: 901 });
});

it('sends a command for another actor over HTTP, with its key, again when no answer came', async () => {
  const { device, client } = await opened();
  let tries = 0;
  device.server.route = ({ path }) => {
    if (!path.includes('/commands/')) return undefined;
    tries += 1;
    return tries === 1 ? { status: 502, body: '<html>' } : { status: 200, body: { output: null } };
  };
  const room = ['room', LANTERN, 'channel-1' as never] as const;
  const ran = fateOf(client.run('tasks.dismiss', { taskId: 't' as TaskId }, room));
  await device.clock.pass(10 * SECOND);
  expect(ran.is).toBe('there');
  const calls = device.server.asked.filter(({ path }) => path.endsWith('/ws-lantern/commands/tasks.dismiss'));
  expect(calls).toHaveLength(2);
  expect(calls[0]?.body).toEqual({ actorKey: room, input: { taskId: 't' } });
  expect(calls[0]?.headers).toEqual(calls[1]?.headers);
  expect(device.server.heard).toEqual([]);
});
