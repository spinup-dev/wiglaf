// CLI-2 (security): signing out removes everything from the device. Here with a store the test can look into, and with the phone's database.
// CLI-2.spec.ts looks into a real browser's storage and caches.
import { afterEach, expect, it } from 'vitest';
import { DONE } from './actor.ts';
import { type OpenClient, openPhoneDoor } from './built.ts';
import { type OpenStore, PRIVATE_WORDS, type Stage, settle, stage, textsOf, turn, watched } from './kit.ts';
import { contactsOf, HOME, KABIR, KAVERI, KIRAN, LANTERN, MARK, MINUTE, OTHER_MARK, SECOND } from './people.ts';
import { type OpenPhoneDatabase, phoneDatabase } from './phone-database.ts';

const FIND = { words: 'kiran' };
const databases: OpenPhoneDatabase[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.throwAway();
});

/** Each workspace answers with its own private words. */
const withContacts = (on: Stage): void => {
  for (const ws of [LANTERN, HOME, KAVERI])
    on.server.agent(ws).decide = (act) =>
      act.what === 'contacts.find' ? { kind: 'done', output: contactsOf(ws) } : DONE;
};
/** A person who has looked at things, and whose words still wait. */
const inUse = async (on: Stage): Promise<OpenClient> => {
  withContacts(on);
  const client = await on.open();
  await on.clock.pass(SECOND);
  expect(await client.read('contacts.find', FIND)).toMatchObject({ kind: 'done', output: contactsOf(LANTERN) });
  on.agent.tell({ type: 'changed', event: 'contacts.changed', ref: KIRAN });
  await on.fly();
  watched(client.send(turn(PRIVATE_WORDS)));
  await on.clock.pass(SECOND);
  return client;
};
const everything = async ({ store }: Stage): Promise<string> => {
  const keys = await store.keys();
  return [...keys, ...(await Promise.all(keys.map(store.read)))].join('\n');
};
/** Whatever this person is known by, and whatever they wrote or read. */
const OF_MEERA = [MARK, OTHER_MARK, 'user-meera', LANTERN, HOME, 'kiran'];
const leftOf = (text: string): string[] => OF_MEERA.filter((word) => text.includes(word));

it('keeps what is needed without a connection, so that there is something to remove', async () => {
  const on = stage();
  await inUse(on);
  expect(await everything(on)).toContain(PRIVATE_WORDS);
});

it('leaves nothing in the store after signing out with a connection', async () => {
  const on = stage();
  const client = await inUse(on);
  await on.land();
  await client.signOut();
  await on.clock.pass(MINUTE);
  expect(leftOf(await everything(on))).toEqual([]);
  expect(on.server.me).toBeNull();
  expect(on.server.openLines).toBe(0);
});

it('leaves nothing in the store after signing out without one', async () => {
  const on = stage();
  const client = await inUse(on);
  const out = watched(client.signOut());
  await on.clock.pass(MINUTE);
  expect(out.state).not.toBe('open');
  expect(leftOf(await everything(on))).toEqual([]);
});

it('leaves no letter in the file of the phone, also not where a row was', async () => {
  const database = phoneDatabase();
  databases.push(database);
  const on = stage((await openPhoneDoor()).phoneStore(database));
  const client = await inUse(on);
  expect(database.bytes()).toContain(MARK);
  await on.land();
  await client.signOut();
  await on.clock.pass(MINUTE);
  expect(leftOf(database.bytes())).toEqual([]);
});

it('gives nothing back from memory after signing out', async () => {
  const on = stage();
  const client = await inUse(on);
  await client.signOut().catch(() => undefined);
  const read = watched(client.read('contacts.find', FIND));
  await on.clock.pass(MINUTE);
  expect(leftOf(JSON.stringify(read))).toEqual([]);
  expect(leftOf(JSON.stringify(watched(Promise.resolve(connectionOf(client)))))).toEqual([]);
});
/** It may also say that there's nobody any more. */
const connectionOf = (client: OpenClient): unknown => {
  try {
    return client.connection();
  } catch {
    return null;
  }
};

it('does not keep an answer that arrives after the person has gone', async () => {
  const on = stage();
  withContacts(on);
  const client = await on.open();
  await on.clock.pass(SECOND);
  on.agent.isHolding = true;
  watched(client.read('contacts.find', FIND));
  watched(client.send(turn(PRIVATE_WORDS)));
  await settle();
  const out = watched(client.signOut());
  await settle();
  on.agent.release();
  await on.clock.pass(MINUTE);
  expect(out.state).toBe('kept');
  expect(leftOf(await everything(on))).toEqual([]);
});

it('never sends what one person wrote as the next one', async () => {
  const on = stage();
  const client = await inUse(on);
  await client.signOut().catch(() => undefined);
  on.server.me = KABIR;
  await on.land();
  const next = await on.open();
  await on.clock.pass(10 * MINUTE);
  expect(next.connection().me.id).toBe(KABIR.id);
  const all = [LANTERN, HOME, KAVERI].flatMap((ws) => textsOf(on.server.agent(ws)));
  expect(all).toEqual([]);
  expect(leftOf(await everything(on))).toEqual([]);
});

it('takes nothing over when someone else is signed in the next time', async () => {
  const on = stage();
  const client = await inUse(on);
  // The session was ended from another device, and the browser closed before it heard of it.
  await client.close();
  on.server.me = KABIR;
  await on.land();
  await on.open();
  await on.clock.pass(10 * MINUTE);
  expect([LANTERN, HOME, KAVERI].flatMap((ws) => textsOf(on.server.agent(ws)))).toEqual([]);
  expect(leftOf(await everything(on))).toEqual([]);
});

it('leaves nothing of the first workspace after switching to the second', async () => {
  const on = stage();
  const client = await inUse(on);
  await on.land();
  await client.switchTo(HOME);
  await on.clock.pass(MINUTE);
  expect(client.connection()).toMatchObject({ workspaceId: HOME, line: 'online' });
  // `me` names all workspaces of the person, so only its own lists are looked for here.
  const kept = await everything(on);
  expect(kept).not.toContain(PRIVATE_WORDS);
  expect(kept).not.toContain(contactsOf(LANTERN)[0]?.name);
  expect(await client.read('contacts.find', FIND)).toMatchObject({ output: contactsOf(HOME) });
  expect([...on.agent.lines].filter((line) => line.isOpen)).toEqual([]);
});

it('drops what the first workspace still says after switching', async () => {
  const on = stage();
  withContacts(on);
  const client = await on.open();
  await on.clock.pass(SECOND);
  const events: string[] = [];
  client.on((event) => events.push(event.type));
  on.agent.isHolding = true;
  const late = watched(client.read('contacts.find', FIND));
  await settle();
  const [old] = [...on.agent.lines];
  await client.switchTo(HOME);
  on.agent.release();
  old?.listener.heard(JSON.stringify({ type: 'members_changed', channel: LANTERN, seq: 1, at: 0 }));
  await on.clock.pass(MINUTE);
  expect(events).not.toContain('members_changed');
  expect(JSON.stringify(late.value ?? null)).not.toContain(MARK);
  expect(await everything(on)).not.toContain(contactsOf(LANTERN)[0]?.name);
});
