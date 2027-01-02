// Who may see and do what, through the fakes. Each test names the rule that the fake breaks.
import { expect, it } from 'vitest';
import { RIGHTS, type Right, type Role } from '../../../../contracts/protocol/policy.ts';
import type { ChannelAdapter, FileStore } from '../../../../contracts/protocol/ports.ts';
import type { Access, ActorDoor, Sessions } from '../../../../contracts/protocol/services.ts';
import { AGENT, bytes, caller, fake, KAVERI, LANTERN, LINA, MEERA } from './kit.ts';

// ACC-2 and RIGHTS in contracts/protocol/policy.ts. roles-models.ts only ever refuses a guest, so a member may manage people and see the bill.
it('refuses every right that the table of rights answers with no', async () => {
  const access = fake<Access>('Access');
  const allowed: string[] = [];
  for (const [right, roles] of Object.entries(RIGHTS) as [Right, Record<Role, string>][]) {
    for (const [role, answer] of Object.entries(roles) as [Role, string][]) {
      if (answer === 'no' && (await access.require(caller({ role }), right)).ok) allowed.push(`${role}: ${right}`);
    }
  }
  expect(allowed).toEqual([]);
});

// INV-10, and NOT_FOUND in contracts/protocol/errors.ts: "also for something that exists and isn't theirs".
it("does not let a caller use another workspace's agent", async () => {
  const said = await fake<Access>('Access').require(caller(), 'use', ['agent', KAVERI, AGENT]);
  expect(said).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
});

// INV-10 and ACC-1: every actor asks who it is. The fake door runs a command in any customer's agent.
it("does not run a command in another workspace's agent", async () => {
  const actors = fake<ActorDoor>('ActorDoor');
  const ran = await actors.run(['agent', KAVERI, AGENT], caller(), 'tasks.list', {}, 'key-1');
  expect(ran).toMatchObject({ kind: 'failed', error: { code: 'NOT_FOUND' } });
});

it("does not send to another workspace's agent", async () => {
  const actors = fake<ActorDoor>('ActorDoor');
  const sent = await actors.send(['agent', KAVERI, AGENT], caller(), { type: 'resume', lastSeq: 0 });
  expect(sent).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
});

// ACC-4: "the next question after it is answered no".
it('answers no for a person after shut', async () => {
  const access = fake<Access>('Access');
  await access.shut(LANTERN, LINA);
  const lina = caller({ by: { kind: 'person', id: LINA }, onBehalfOf: LINA, role: 'member' });
  expect((await access.require(lina, 'use')).ok).toBe(false);
  expect((await access.require(caller(), 'use')).ok).toBe(true);
});

// ACC-7: a session that was ended is refused.
it('knows nobody after all sessions of the person were ended', async () => {
  const sessions = fake<Sessions>('Sessions');
  const request = (): Request => new Request('https://app.example.invalid/me');
  const before = await sessions.caller(request());
  if (!before.ok) throw new Error('The fake session must start signed in');
  await sessions.end(before.value.onBehalfOf, 'all');
  expect(await sessions.caller(request())).toMatchObject({ ok: false, error: { code: 'NOT_SIGNED_IN' } });
});

// DAT-13: "Asking with the other's key is refused". get() refuses, and signedUrl() gives a link. It has no Result, so a refusal is thrown.
it("gives no link to another workspace's file", async () => {
  const store = fake<FileStore>('FileStore');
  const { key } = await store.put(LANTERN, bytes('The offer for Kaveri Textiles'));
  await expect(store.signedUrl(KAVERI, key, 60)).rejects.toThrow();
  expect(await store.signedUrl(LANTERN, key, 60)).toContain('http');
});

// AD-04 and API-12: null when a message names no team, chat or number. The fake says "chat-1", so the message gets to whoever linked that one.
it('says null when a message names no address', async () => {
  const adapter = fake<ChannelAdapter>('ChannelAdapter');
  const request = new Request('https://app.example.invalid/hooks/telegram', { method: 'POST', body: '{"events":[]}' });
  expect(await adapter.externalId(request)).toBeNull();
});

// AD-02: a changed letter fails. ports.ts: "Checks the signature on the untouched body". The fake compares a header with the secret and never reads the body.
it('does not accept one signature for two different bodies', async () => {
  const adapter = fake<ChannelAdapter>('ChannelAdapter');
  const signed = (text: string): Request =>
    new Request('https://app.example.invalid/hooks/telegram', {
      method: 'POST',
      headers: { 'x-fake-signature': 'secret', 'x-fake-chat': 'chat-1' },
      body: JSON.stringify({ events: [{ kind: 'message', text, externalUserId: MEERA }] }),
    });
  const answers = [await adapter.verify(signed('yes'), 'secret'), await adapter.verify(signed('no'), 'secret')];
  expect(answers).not.toEqual([true, true]);
});
