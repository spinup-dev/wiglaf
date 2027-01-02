// API-1 The same key twice does the work once and gives the same answer.
import { describe, expect, it } from 'vitest';
import { agentOf, fail, LANTERN, type Name, ok } from './people.ts';
import { failing, ONE_FOR_EACH } from './registry.ts';
import { codeOf, fieldOf, fileOf, IN_LANTERN, PNG } from './routes.ts';
import type { Api } from './world.ts';
import { makeWorld, openApi } from './world.ts';

const COPIES = 50;
const turnsOf = (name: Name): string => `${IN_LANTERN}/agents/${agentOf(name)}/turns`;
const say = (api: Api, text: string, key: string, as: Name = 'meera') =>
  api.ask('POST', turnsOf(as), { as, headers: { 'idempotency-key': key }, body: { text } });
const copies = <T>(make: () => Promise<T>): Promise<T[]> => Promise.all(Array.from({ length: COPIES }, make));

describe('API-1 a message', () => {
  it('50 copies at the same moment make 1 turn, and the other 49 get its id', async () => {
    const api = await openApi();
    const answers = await copies(() => say(api, 'Book the room', 'one-press'));
    expect(answers.map(({ status }) => status)).toEqual(Array(COPIES).fill(202));
    expect(api.turns).toHaveLength(1);
    expect(new Set(answers.map((answer) => fieldOf(answer, 'turnId')))).toEqual(new Set([api.turns[0]?.id]));
  });

  it('a copy that comes later gets the same answer, and two presses are two turns', async () => {
    const api = await openApi();
    const first = await say(api, 'Book the room', 'first');
    const again = await say(api, 'Book the room', 'first');
    expect([again.status, again.json]).toEqual([202, first.json]);
    await say(api, 'Book the room', 'second');
    expect(api.turns).toHaveLength(2);
  });

  it('the same key with other content gives 422 KEY_REUSED, and nothing more happens', async () => {
    const api = await openApi();
    const first = await say(api, 'Book the room', 'one-press');
    const other = await say(api, 'Cancel the room', 'one-press');
    expect([first.status, other.status, codeOf(other)]).toEqual([202, 422, 'KEY_REUSED']);
    expect(api.turns.map(({ text }) => text)).toEqual(['Book the room']);
  });

  it("another person's key of the same letters is another key", async () => {
    const api = await openApi();
    await say(api, 'Book the room', 'same-letters');
    const answer = await say(api, 'What is my salary?', 'same-letters', 'kiran');
    expect(answer.status).toBe(202);
    expect(fieldOf(answer, 'turnId')).toBe(api.turns[1]?.id);
  });
});

describe('API-1 a command', () => {
  it('50 copies of a change make it once, and all get what came of it', async () => {
    const api = await openApi();
    const answers = await copies(() =>
      api.press('test.mend', { text: 'the gate' }, { headers: { 'idempotency-key': 'one-press' } }),
    );
    expect(answers.map(({ status, json }) => [status, json])).toEqual(
      Array(COPIES).fill([200, { output: { said: 'the gate' } }]),
    );
    expect(api.acts).toHaveLength(1);
  });

  it('50 copies of an act that needs a yes make one card', async () => {
    const api = await openApi();
    const answers = await copies(() =>
      api.press('test.post', { text: 'hello' }, { headers: { 'idempotency-key': 'one-press' } }),
    );
    expect(api.cards).toHaveLength(1);
    expect(answers.map(({ status, json }) => [status, json])).toEqual(
      Array(COPIES).fill([202, { approvalId: api.cards[0]?.id }]),
    );
    expect(api.acts).toEqual([]);
  });

  it('the key goes along to the actor, so what was done before a crash is not done again after it', async () => {
    const world = makeWorld();
    const before = await openApi(world);
    const headers = { 'idempotency-key': 'one-press' };
    await before.press('test.mend', { text: 'the gate' }, { headers });
    await say(before, 'Book the room', 'another-press');
    world.needs.keys = makeWorld().needs.keys; // the answers were never written
    const after = await openApi(world);
    const again = await after.press('test.mend', { text: 'the gate' }, { headers });
    expect([again.status, again.json]).toEqual([200, { output: { said: 'the gate' } }]);
    expect((await say(after, 'Book the room', 'another-press')).status).toBe(202);
    expect([after.acts.length, after.turns.length]).toEqual([1, 1]);
  });

  it('the same key with other content gives 422 KEY_REUSED', async () => {
    const api = await openApi();
    const headers = { 'idempotency-key': 'one-press' };
    await api.press('test.mend', { text: 'the gate' }, { headers });
    const other = await api.press('test.mend', { text: 'the roof' }, { headers });
    expect([other.status, codeOf(other)]).toEqual([422, 'KEY_REUSED']);
    expect(api.acts).toHaveLength(1);
  });
});

describe('API-1 an upload, which no actor remembers', () => {
  const upload = (api: Api, key: string, body: Uint8Array = PNG, name = 'logo.png') => {
    const file = fileOf(name, 'image/png', body);
    return api.ask('POST', `${IN_LANTERN}/uploads`, { ...file, headers: { ...file.headers, 'idempotency-key': key } });
  };

  it('50 copies at the same moment keep one file, and all get its address', async () => {
    const api = await openApi();
    const answers = await copies(() => upload(api, 'one-drop'));
    expect(answers.map(({ status }) => status)).toEqual(Array(COPIES).fill(201));
    expect(api.files.kept).toHaveLength(1);
    expect(new Set(answers.map((answer) => fieldOf(answer, 'ref')))).toEqual(new Set(['item://library/file/file-1']));
  });

  it('the same key with another name, or with other bytes of the same number, gives 422', async () => {
    const api = await openApi();
    expect((await upload(api, 'one-drop')).status).toBe(201);
    const bytes = Uint8Array.from(PNG);
    bytes.set([7], PNG.length - 1);
    const others = [await upload(api, 'one-drop', PNG, 'other.png'), await upload(api, 'one-drop', bytes)];
    expect(others.map((answer) => [answer.status, codeOf(answer)])).toEqual(Array(2).fill([422, 'KEY_REUSED']));
    expect(api.files.kept).toHaveLength(1);
  });

  it('a try that kept nothing can be made again with its key', async () => {
    const world = makeWorld();
    const { files } = world.needs;
    let isDown = true;
    world.needs.files = (...who) => ({
      ...files(...who),
      upload: async (p) => {
        if (!isDown) return files(...who).upload(p);
        await p.body.cancel();
        return fail('PROVIDER_DOWN');
      },
    });
    const api = await openApi(world);
    expect((await upload(api, 'one-drop')).status).toBe(502);
    isDown = false;
    expect((await upload(api, 'one-drop')).status).toBe(201);
    expect(api.files.kept).toHaveLength(1);
  });
});

describe('API-1 a change without a key', () => {
  it('gives 400, and nothing happens', async () => {
    const api = await openApi();
    await api.press('test.post', { text: 'hello' });
    const reached = api.reached.length;
    const [card] = api.cards;
    const headers = { cookie: 'session=meera', 'content-type': 'application/json' };
    const agent = `${IN_LANTERN}/agents/${agentOf('meera')}`;
    const ways: [string, unknown][] = [
      [`${agent}/turns`, { text: 'hello' }],
      [`${IN_LANTERN}/commands/test.mend`, { input: { text: 'hello' } }],
      [`${IN_LANTERN}/commands/test.post`, { input: { text: 'hello' } }],
      [`${agent}/approvals/${card?.id}/decide`, { decision: 'approve', argsHash: card?.argsHash }],
    ];
    for (const [path, body] of ways) {
      const answer = await api.line.ask('POST', path, { headers, body });
      expect([path, answer.status, codeOf(answer)]).toEqual([path, 400, 'BAD_INPUT']);
    }
    const file = fileOf('logo.png', 'image/png', PNG);
    const sent = { ...file, headers: { ...file.headers, cookie: 'session=meera' } };
    expect((await api.line.ask('POST', `${IN_LANTERN}/uploads`, sent)).status).toBe(400);
    expect(api.reached).toHaveLength(reached);
    expect(api.files.kept).toEqual([]);
  });

  it('a read needs none, and is fresh each time', async () => {
    let n = 0;
    const counting = ONE_FOR_EACH.map((entry) => failing(entry, () => ok(++n)));
    const api = await openApi(makeWorld(counting));
    const headers = { cookie: 'session=meera', 'content-type': 'application/json' };
    const look = () =>
      api.line.ask('POST', `/api/v1/workspaces/${LANTERN}/commands/test.look`, {
        headers,
        body: { input: { text: 'a' } },
      });
    expect((await look()).json).toEqual({ output: 1 });
    expect((await look()).json).toEqual({ output: 2 });
  });
});
