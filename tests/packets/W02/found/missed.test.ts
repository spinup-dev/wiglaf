// Faults that need no screen. Each fails until it's mended, and the comment over it names the rule. The ones with a screen are in missed.spec.ts.
import { expect, it } from 'vitest';
import type { OpenClient } from '../built.ts';
import { openDoor } from '../built.ts';
import { opened, PRIVATE_WORDS, settle, stage, turn, watched } from '../kit.ts';
import { HOME, KAVERI, KIRAN, LANTERN, MARK, MEERA, MINUTE, SECOND } from '../people.ts';
import { deafable, IN_THREE, keptOn, openWith } from './kit.ts';

const idOf = (client: OpenClient): string => client.connection().me.id;

// CLI-2: signing out removes everything from the device. The session's cookie is on it too, and lets the next one in as Meera.
it('does not open as the person who signed out without a connection, once there is one again', async () => {
  const on = await opened();
  await on.fly();
  await on.client.signOut().catch(() => undefined);
  await on.client.close();
  await on.land();
  const next = await on.open().then(idOf, (error: Error) => error.message);
  expect(next).not.toContain(MEERA.id);
});

// CLI-2, for the other tab on the same device: it goes on as if nobody had signed out.
it('shows and keeps nothing more in a second tab after the first has signed out without a connection', async () => {
  const on = await opened();
  const second = await on.open();
  await on.clock.pass(SECOND);
  await on.fly();
  await on.client.signOut().catch(() => undefined);
  await on.clock.pass(MINUTE);
  watched(second.send(turn(PRIVATE_WORDS)));
  await settle();
  expect(await keptOn(on)).not.toContain(MARK);
  expect(idOf(second)).not.toBe(MEERA.id);
});

// CLI-2, and client.ts: signOut() "removes everything of this person from the device". The second press says so, and removes nothing.
it('empties the device when signing out is pressed again after the store had refused', async () => {
  const on = await opened();
  const clear = on.store.clear;
  let times = 0;
  on.store.clear = () => {
    times += 1;
    return times === 1 ? Promise.reject(new Error('the disk is busy')) : clear();
  };
  await expect(on.client.signOut()).rejects.toMatchObject({ code: 'INTERNAL' });
  await on.client.signOut();
  expect(await keptOn(on)).not.toContain(MARK);
});

// CLI-1: messages wait, and "what waits is kept on the device" (built.ts). Nobody can see that, so the same words are written again.
it('shows what waits when the app is opened again without a connection', async () => {
  const on = await opened();
  await on.fly();
  watched(on.client.send(turn('one')));
  await settle();
  await on.client.close();
  const next = (await on.open()) as OpenClient & { waiting(): readonly { message: unknown }[] };
  await on.clock.pass(MINUTE);
  expect(next.waiting()).toMatchObject([{ message: { text: 'one' } }]);
});

// CLI-1: the page says from when it is. SPEC.md 5.3: a token lasts 15 minutes, so after that no line can still stand.
it('notices within an hour that its line is dead, also when nobody presses anything', async () => {
  const on = stage();
  const wire = deafable(on);
  const client = await openWith(wire.needs);
  await on.clock.pass(SECOND);
  wire.deafen();
  on.agent.tell({ type: 'changed', event: 'contacts.changed', ref: KIRAN });
  const heard: string[] = [];
  client.on((event) => heard.push(event.type));
  await on.clock.pass(60 * MINUTE);
  expect({ lines: wire.lines() > 1, heard: heard.includes('changed') }).toEqual({ lines: true, heard: true });
});

// errors.ts: "Expected failures are values, not exceptions". A browser whose database is broken says this on each call.
it('opens in a browser whose database does not work', async () => {
  const on = stage();
  const broken = () => Promise.reject(new Error('Internal error opening backing store for indexedDB.open.'));
  on.store = { read: broken, write: broken, keys: broken, clear: broken };
  const { createClient } = await openDoor();
  const made = await createClient(on.needs()).then(
    ({ ok }) => ok,
    (error: Error) => `it threw: ${error.message}`,
  );
  expect(made).toBe(true);
  on.server.me = null;
  const nobody = await createClient(on.needs()).catch((error: Error) => `it threw: ${error.message}`);
  expect(nobody).toMatchObject({ ok: false, error: { code: 'NOT_SIGNED_IN' } });
});

// SPEC.md 5.1: the menu under the person's name switches between workspaces, and makes new ones.
it('switches to a workspace that was made, or joined, since the line began', async () => {
  const on = await opened();
  on.server.me = IN_THREE;
  const switched = watched(on.client.switchTo(KAVERI));
  await on.clock.pass(10 * SECOND);
  expect(switched.error).toBeUndefined();
  expect(on.client.connection().workspaceId).toBe(KAVERI);
});

// built.ts: switchTo() is "done when the other workspace is open". The last press says where the person wants to be, and it's passed over
// while the last words go out. Both promises are fulfilled all the same.
it.each([LANTERN, KAVERI])('ends where the person pressed last when they change their mind: %s', async (ws) => {
  const on = stage();
  on.server.me = IN_THREE;
  const client = await on.open();
  await on.clock.pass(SECOND);
  on.agent.isHolding = true;
  watched(client.send(turn('one')));
  await settle();
  watched(client.switchTo(HOME));
  await settle();
  watched(client.switchTo(ws));
  await on.clock.pass(10 * SECOND);
  expect(client.connection().workspaceId).toBe(ws);
});

// built.ts: after a switch "nothing of the first is left". Each double press leaves a workspace behind that nobody can close.
it('asks for nothing more in the background after a workspace was pressed twice, and after signing out', async () => {
  const on = await opened();
  watched(on.client.switchTo(HOME));
  watched(on.client.switchTo(HOME));
  await on.clock.pass(10 * SECOND);
  const asked = on.server.asked.length;
  await on.clock.pass(60 * MINUTE);
  const meanwhile = on.server.asked.length - asked;
  await on.client.signOut();
  const before = on.server.asked.length;
  await on.clock.pass(60 * MINUTE);
  // One that's open alone asks nothing here. A few for a new token would be fine.
  expect({ isQuiet: meanwhile <= 20, afterSigningOut: on.server.asked.length - before }).toEqual({
    isQuiet: true,
    afterSigningOut: 0,
  });
});
