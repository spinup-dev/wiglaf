// API-7 Every command in the registry runs through the command door, and only there.
import { describe, expect, it } from 'vitest';
import type { Answer } from './http.ts';
import { AS_KEY, agentOf, CHANNEL, LANTERN, NORTHGATE, NOWHERE, PEOPLE } from './people.ts';
import { ALL_COMMANDS } from './registry.ts';
import { codeOf, fieldOf, IN_AGENT, IN_LANTERN } from './routes.ts';
import { ALL_IDS, chanceFrom, inputFor } from './samples.ts';
import { type Api, MINUTE, makeWorld, openApi } from './world.ts';

const HELLO = { text: 'hello' };
const OWN = ['agent', LANTERN, agentOf('meera')];
const said = ({ status, json }: Answer) => [status, json];
const refused = (answer: Answer) => [answer.status, codeOf(answer)];

describe('API-7 one command of each risk', () => {
  it('a read answers, and so do a draft and a change', async () => {
    const api = await openApi();
    for (const id of ['test.look', 'test.sketch', 'test.mend']) {
      expect([id, ...said(await api.press(id, HELLO))]).toEqual([id, 200, { output: { said: 'hello' } }]);
    }
    expect(api.acts.map(({ command }) => command)).toEqual(['test.look', 'test.sketch', 'test.mend']);
  });

  it('a consequential one gives 202 with its card, and does nothing', async () => {
    const api = await openApi();
    expect(said(await api.press('test.post', HELLO))).toEqual([202, { approvalId: api.cards[0]?.id }]);
    const pushy = { 'x-approved': 'true', 'x-risk': 'read', prefer: 'return=representation' };
    const second = await api.ask('POST', `${IN_LANTERN}/commands/test.post?approved=true&risk=read`, {
      headers: pushy,
      body: { input: HELLO },
    });
    expect(said(second)).toEqual([202, { approvalId: api.cards[1]?.id }]);
    expect(api.acts).toEqual([]);
  });

  it('one without the right gives 403', async () => {
    const api = await openApi();
    expect(refused(await api.press('test.manage', HELLO, { as: 'kiran' }))).toEqual([403, 'NOT_ALLOWED']);
    expect(api.acts).toEqual([]);
    expect((await api.press('test.manage', HELLO)).status).toBe(200);
  });

  it('an unknown one gives 404, also when contracts/protocol knows it and this registry does not', async () => {
    const api = await openApi();
    for (const id of [
      'test.nothing',
      'tasks.list',
      'mail.send',
      '__proto__',
      'constructor',
      'toString',
      'approvals.decide',
    ]) {
      expect([id, ...refused(await api.press(id, {}))]).toEqual([id, 404, 'NOT_FOUND']);
    }
    expect(api.acts).toEqual([]);
  });

  it('one that returns nothing gives 200 with nothing in it', async () => {
    const api = await openApi();
    const answer = await api.press('test.hush', HELLO);
    expect(answer.status).toBe(200);
    expect([undefined, null]).toContain(fieldOf(answer, 'output'));
    expect(api.acts).toHaveLength(1);
  });

  it('nobody signed in gives 401, and nothing happens', async () => {
    const api = await openApi();
    const answer = await api.line.ask('POST', `${IN_LANTERN}/commands/test.mend`, {
      headers: { 'content-type': 'application/json', 'idempotency-key': 'k' },
      body: { input: HELLO },
    });
    expect(refused(answer)).toEqual([401, 'NOT_SIGNED_IN']);
    expect(api.reached).toEqual([]);
  });
});

describe('API-7 all of them, and only there', () => {
  it('every command of contracts/protocol that a person may use answers as its risk says', async () => {
    const api = await openApi(makeWorld(ALL_COMMANDS));
    const chance = chanceFrom(7);
    for (const { id, risk, usedBy } of ALL_COMMANDS) {
      if (usedBy === 'agent') continue;
      api.clock.advance(MINUTE);
      const answer = await api.press(id, inputFor(ALL_IDS.find((one) => one === id) ?? 'tasks.list', chance));
      expect([id, answer.status]).toEqual([id, risk === 'consequential' ? 202 : 200]);
    }
    expect(api.acts.some(({ command }) => command === 'mail.send')).toBe(false);
  });

  it('no other method and no other address runs one', async () => {
    const api = await openApi();
    const door = `${IN_LANTERN}/commands/test.mend`;
    const tries: [string, string][] = [
      ['GET', `${door}?input=${encodeURIComponent(JSON.stringify(HELLO))}`],
      ['PUT', door],
      ['PATCH', door],
      ['DELETE', door],
      ['POST', `${IN_LANTERN}/test/mend`],
      ['POST', `${IN_LANTERN}/test.mend`],
      ['POST', `${IN_LANTERN}/commands`],
      ['POST', '/api/v1/commands/test.mend'],
      ['POST', `/workspaces/${LANTERN}/commands/test.mend`],
    ];
    for (const [method, path] of tries) {
      const sent = method === 'GET' ? {} : { body: { id: 'test.mend', input: HELLO } };
      const { status } = await api.ask(method, path, sent);
      expect([method, path, [404, 405].includes(status)]).toEqual([method, path, true]);
    }
    expect(api.reached).toEqual([]);
  });
});

describe('API-7 which actor runs it', () => {
  const on = (api: Api, actorKey: unknown, as: 'meera' | 'kiran' = 'meera') =>
    api.ask('POST', `${IN_LANTERN}/commands/test.look`, { as, body: { actorKey, input: HELLO } });

  it("without an actorKey it's the person's own agent, with one it's that one", async () => {
    const api = await openApi();
    await api.press('test.look', HELLO);
    await api.press('test.look', HELLO, { as: 'kiran' });
    expect((await on(api, ['agent', LANTERN, CHANNEL])).status).toBe(200);
    expect(api.reached.map(({ to }) => to)).toEqual([
      OWN,
      ['agent', LANTERN, agentOf('kiran')],
      ['agent', LANTERN, CHANNEL],
    ]);
  });

  it("another workspace's and a colleague's own are as good as not there", async () => {
    const api = await openApi();
    const keys = [
      ['agent', NORTHGATE, agentOf('meera', NORTHGATE)],
      ['agent', NORTHGATE, agentOf('tomas', NORTHGATE)],
      ['agent', LANTERN, agentOf('kiran')],
      ['agent', LANTERN, NOWHERE],
    ];
    const answers = await Promise.all(keys.map((key) => on(api, key)));
    expect(answers.map(refused)).toEqual(Array(keys.length).fill([404, 'NOT_FOUND']));
    expect(new Set(answers.map(({ text }) => text)).size).toBe(1);
    expect([400, 404]).toContain((await on(api, ['quota', 'gmail'])).status);
    expect(api.reached).toEqual([]);
  });

  it('a token names only actors that the person may open', async () => {
    const api = await openApi();
    const headers = { cookie: 'session=meera', 'content-type': 'application/json' };
    const ask = (actors: string[]) => api.line.ask('POST', `${IN_LANTERN}/actor-token`, { headers, body: { actors } });
    const own = OWN.join('/');
    const answer = await ask([]);
    const now = api.clock.now();
    expect(said(answer)).toEqual([200, { token: 'signed-1', actors: [own], exp: expect.any(Number) }]);
    const exp = Number(fieldOf(answer, 'exp'));
    expect(Math.abs(exp - now - 15 * MINUTE)).toBeLessThan(1000);
    expect(api.signed[0]).toMatchObject({
      ...{ sub: PEOPLE.meera.id, ws: LANTERN, role: 'owner', actors: [own], exp: Math.floor(exp / 1000) },
    });
    for (const other of [agentOf('kiran'), NOWHERE]) {
      expect((await ask([own, `agent/${LANTERN}/${other}`])).status).toBe(404);
    }
    expect((await ask([`agent/${NORTHGATE}/${agentOf('meera', NORTHGATE)}`])).status).toBe(404);
    expect(api.signed).toHaveLength(1);
  });
});

describe('API-7 a yes, which is no command', () => {
  const withCard = async () => {
    const api = await openApi();
    await api.press('test.post', HELLO);
    const [card] = api.cards;
    const path = `${IN_AGENT}/approvals/${card?.id}`;
    const yes = { decision: 'approve', argsHash: card?.argsHash };
    return { api, path, yes };
  };

  it('works once, for exactly what was shown', async () => {
    const { api, path, yes } = await withCard();
    expect((await api.ask('GET', path)).json).toMatchObject({ args: HELLO, argsHash: yes.argsHash, status: 'pending' });
    const wrong = await api.ask('POST', `${path}/decide`, { body: { ...yes, argsHash: '0'.repeat(64) } });
    expect(refused(wrong)).toEqual([409, 'APPROVAL_ARGS_MISMATCH']);
    expect((await api.ask('POST', `${path}/decide`, { body: { decision: 'approve' } })).status).toBe(400);
    expect(api.acts).toEqual([]);
    expect((await api.ask('POST', `${path}/decide`, { body: yes })).status).toBe(200);
    expect(refused(await api.ask('POST', `${path}/decide`, { body: yes }))).toEqual([409, 'APPROVAL_ALREADY_DECIDED']);
    expect(api.acts).toEqual([{ command: 'test.post', input: HELLO }]);
  });

  it("isn't taken from an API key, nor from someone else", async () => {
    const { api, path, yes } = await withCard();
    const headers = { ...AS_KEY, 'content-type': 'application/json', 'idempotency-key': 'by-key' };
    const byKey = await api.line.ask('POST', `${path}/decide`, { headers, body: yes });
    expect([401, 403]).toContain(byKey.status);
    expect((await api.ask('POST', `${path}/decide`, { as: 'kiran', body: yes })).status).toBe(404);
    expect(api.acts).toEqual([]);
    expect(api.cards.map(({ status }) => status)).toEqual(['pending']);
  });

  it("isn't taken from a guest, who may not say yes", async () => {
    const { api, yes } = await withCard();
    const path = `${IN_LANTERN}/agents/${CHANNEL}/approvals/${api.cards[0]?.id}/decide`;
    expect(refused(await api.ask('POST', path, { as: 'lina', body: yes }))).toEqual([403, 'NOT_ALLOWED']);
    expect(api.acts).toEqual([]);
  });

  it('comes too late after its time, and says so', async () => {
    const { api, path, yes } = await withCard();
    api.clock.advance(7 * 24 * 60 * MINUTE + MINUTE);
    expect(refused(await api.ask('POST', `${path}/decide`, { body: yes }))).toEqual([410, 'EXPIRED']);
    expect(api.acts).toEqual([]);
  });

  it('to a card that was edited opens the new one', async () => {
    const { api, path, yes } = await withCard();
    expect((await api.ask('POST', `${path}/revise`, { body: { args: { text: 'other' } } })).status).toBe(201);
    const answer = await api.ask('POST', `${path}/decide`, { body: yes });
    expect(refused(answer)).toEqual([409, 'CONFLICT']);
    expect(fieldOf(answer, 'error')).toMatchObject({ replacedBy: api.cards[1]?.id });
    expect(api.acts).toEqual([]);
  });
});
