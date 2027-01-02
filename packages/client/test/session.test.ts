// What the packet's own tests leave open about who is there: someone else at the same device, another workspace, and a tab that was closed.
import { expect, it } from 'vitest';
import type { CommandAnswer, ServerEvent, TaskId } from '../../protocol/src/index.ts';
import { createClient } from '../application/create-client.ts';
import { Device, DONE, HOME, LANTERN, MEERA, personOf, settle } from './fakes.ts';
import { everything, fateOf, fly, land, MINUTE, open, opened, refused, SECOND, textsOf, turn } from './visit.ts';

it('puts the token nowhere but in the handshake', async () => {
  const { device } = await opened();
  expect(device.server.line.path).toBe('/socket/agent/ws-lantern/agent-of-meera');
  expect(everything(device)).not.toContain('secret-token');
});

it('never sends what one person wrote as someone else in the same workspace', async () => {
  const { device, client, events } = await opened();
  await fly(device);
  const fate = fateOf(client.send(turn('from Meera')));
  await settle();
  // In another tab Meera signed out and Kabir signed in. They share a workspace, so a token would be given.
  device.server.me = personOf('kabir', LANTERN);
  await land(device);
  expect(textsOf(device)).toEqual([]);
  expect(fate.is).toEqual({ code: 'NOT_SIGNED_IN' });
  expect(client.connection().me.id).toBe('');
  expect(device.store.rows.size).toBe(0);
  expect(events.filter(({ type }) => type === 'error')).toEqual([]);
});

it('leaves alone what the next person already has on the device', async () => {
  const { device, client } = await opened();
  device.store.rows.set('me', JSON.stringify({ me: personOf('kabir', LANTERN), ws: LANTERN }));
  device.store.rows.set('out/kabir/ws-lantern/1/k', 'of Kabir');
  device.store.rows.set('read/meera/ws-lantern/q', 'of Meera');
  await client.signOut();
  expect([...device.store.rows.keys()]).toEqual(['me', 'out/kabir/ws-lantern/1/k']);
});

it('empties the device when a route says that the session has ended', async () => {
  const { device, client } = await opened();
  device.server.route = ({ path }) => (path.endsWith('/speech') ? { status: 401, body: null } : undefined);
  expect(await client.write(new Blob(['a']))).toEqual(refused('NOT_SIGNED_IN'));
  await settle();
  expect(device.store.rows.size).toBe(0);
  expect(client.ground.isOpen()).toBe(false);
  expect(await client.run('tasks.dismiss', { taskId: 't' as TaskId })).toEqual(refused('NOT_SIGNED_IN'));
  await expect(client.send(turn('x'))).rejects.toEqual({ code: 'NOT_SIGNED_IN' });
  await expect(client.switchTo(HOME)).rejects.toEqual({ code: 'NOT_SIGNED_IN' });
});

it('empties the device without a connection, and says that the session still stands until it is ended', async () => {
  const { device, client } = await opened();
  await fly(device);
  await expect(client.signOut()).rejects.toEqual({ code: 'PROVIDER_DOWN' });
  expect(device.store.rows.size).toBe(0);
  await land(device);
  expect(device.server.asked.some(({ path }) => path === '/api/auth/sign-out')).toBe(false);
  await client.signOut();
  expect(device.server.asked.at(-1)?.path).toBe('/api/auth/sign-out');
});

it('leaves a workspace that the person was taken out of, and goes to another of theirs', async () => {
  const { device, client } = await opened();
  await client.read('contacts.find', { words: 'k' });
  device.store.rows.set('read/meera/ws-lantern/q', 'private');
  device.server.me = personOf('meera', HOME);
  device.server.line.end(4403);
  await device.clock.pass(MINUTE);
  expect(client.connection()).toMatchObject({ workspaceId: HOME, line: 'online' });
  expect(everything(device)).not.toContain('ws-lantern');
});

it('refuses a workspace that is not theirs, and stays', async () => {
  const { client } = await opened();
  await expect(client.switchTo('ws-other' as typeof HOME)).rejects.toEqual({ code: 'NOT_FOUND' });
  await client.switchTo(LANTERN);
  expect(client.connection()).toMatchObject({ workspaceId: LANTERN, line: 'online' });
});

it('brings what is under way to the first workspace before it opens the second', async () => {
  const { device, client } = await opened();
  let answer: (answer: CommandAnswer) => void = () => undefined;
  device.server.answer = () => new Promise((resolve) => (answer = resolve));
  const fate = fateOf(client.send(turn('last words')));
  await settle();
  const switched = fateOf(client.switchTo(HOME));
  await device.clock.pass(SECOND);
  expect([switched.is, client.connection().workspaceId]).toEqual([undefined, LANTERN]);
  answer(DONE);
  await settle();
  expect([fate.is, switched.is]).toEqual(['there', 'there']);
  expect(client.connection().workspaceId).toBe(HOME);
});

it('switches after a few seconds all the same, and says that nobody knows what became of it', async () => {
  const { device, client } = await opened();
  device.server.answer = () => new Promise(() => undefined);
  const fate = fateOf(client.send(turn('last words')));
  const switched = fateOf(client.switchTo(HOME));
  await device.clock.pass(5 * SECOND);
  expect([fate.is, switched.is]).toEqual([{ code: 'UNCLEAR_OUTCOME' }, 'there']);
  expect(everything(device)).not.toContain('last words');
});

it('says so when it has to drop what a closed tab wrote', async () => {
  const device = new Device();
  const first = await open(device);
  await fly(device);
  void first.send(turn('from the closed tab'));
  await settle();
  await first.close();
  const second = await open(device);
  const events: ServerEvent[] = [];
  second.on((event) => events.push(event));
  await second.switchTo(HOME);
  expect(events).toMatchObject([{ type: 'error', code: 'PROVIDER_DOWN' }]);
  expect(everything(device)).not.toContain('from the closed tab');
});

it('goes on without a place to write things down', async () => {
  const { device, client } = await opened();
  device.store.isBroken = true;
  await client.send(turn('one'));
  expect(textsOf(device)).toEqual(['one']);
  await expect(client.signOut()).rejects.toEqual({ code: 'INTERNAL' });
  expect(device.server.asked.at(-1)?.path).toBe('/api/auth/sign-out');
});

it('does not let one part that breaks take the events from the others', async () => {
  const { device, client } = await opened();
  const thrown: unknown[] = [];
  const catchIt = (error: unknown) => thrown.push(error);
  const others = process.listeners('uncaughtException');
  process.removeAllListeners('uncaughtException');
  process.once('uncaughtException', catchIt);
  client.on(() => {
    throw new Error('a broken part');
  });
  const heard: string[] = [];
  client.on(({ type }) => heard.push(type));
  device.server.line.say({ type: 'reaction_changed', messageId: 'm', seq: 1, at: 1 });
  await settle();
  for (const other of others) process.on('uncaughtException', other);
  expect(heard).toEqual(['reaction_changed']);
  expect(thrown).toMatchObject([{ message: 'a broken part' }]);
});

it('says why it cannot open', async () => {
  const device = new Device();
  device.server.isUp = false;
  expect(await createClient(device.needs)).toMatchObject({ ok: false, error: { code: 'PROVIDER_DOWN' } });
  device.server.isUp = true;
  device.server.me = { ...MEERA, workspaces: [] };
  expect(await createClient(device.needs)).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
});

it('opens with what it kept when GET /me never answers', async () => {
  const { device, client } = await opened();
  await client.close();
  const made = createClient({ ...device.needs, ask: () => new Promise(() => undefined) });
  await device.clock.pass(15 * SECOND);
  expect(await made).toMatchObject({ ok: true });
});
