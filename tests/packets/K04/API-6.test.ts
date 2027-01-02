// API-6 The API's answers carry the right security headers: on every route, and also when it refuses.
import { describe, expect, it } from 'vitest';
import type { Answer } from './http.ts';
import { AS_KEY, NOWHERE } from './people.ts';
import { failing, ONE_FOR_EACH } from './registry.ts';
import { IN_AGENT, IN_LANTERN, routeCases } from './routes.ts';
import { makeWorld, openApi, PAGE } from './world.ts';

const textOf = (answer: Answer, name: string): string => String(answer.headers[name] ?? '').toLowerCase();
const isUnframed = (answer: Answer): boolean =>
  textOf(answer, 'x-frame-options') === 'deny' ||
  /frame-ancestors 'none'/.test(textOf(answer, 'content-security-policy'));
/** What's missing, in words. */
const missing = (answer: Answer, isPublic = false): string[] => [
  ...(answer.bytes.length && !textOf(answer, 'content-type') ? ['a content type'] : []),
  ...(answer.json !== undefined && !textOf(answer, 'content-type').startsWith('application/json')
    ? ['JSON as its type']
    : []),
  ...(textOf(answer, 'x-content-type-options') === 'nosniff' ? [] : ['no sniffing']),
  ...(isUnframed(answer) ? [] : ['no framing']),
  ...(isPublic || /\bno-store\b/.test(textOf(answer, 'cache-control')) ? [] : ['no caching']),
];

describe('API-6 the headers', () => {
  it('stand on a right answer of every route', async () => {
    const api = await openApi();
    for (const { name, method, path, sent, status, isPublic } of await routeCases(api)) {
      const answer = await api.ask(method, path, sent);
      expect([name, answer.status, missing(answer, isPublic)]).toEqual([name, status, []]);
    }
  });

  it('stand on a refusal of every route: nobody signed in, and a workspace that is not there', async () => {
    const api = await openApi();
    for (const { name, method, path, sent, isPublic } of await routeCases(api)) {
      if (isPublic) continue;
      const headers = { 'idempotency-key': `nobody-${name.replaceAll(' ', '-')}`, ...sent.headers };
      const unknown = await api.line.ask(method, path, { ...sent, headers });
      expect([name, missing(unknown)]).toEqual([name, []]);
      const elsewhere = path.replace(/workspaces\/[^/]+/, `workspaces/${NOWHERE}`);
      expect([name, missing(await api.ask(method, elsewhere, sent))]).toEqual([name, []]);
    }
  });

  it('stand on every other kind of no', async () => {
    const down = ONE_FOR_EACH.map((entry) => (entry.id === 'test.sketch' ? failing(entry) : entry));
    const api = await openApi(makeWorld(down));
    const many = () => api.ask('POST', `${IN_AGENT}/turns`, { body: { text: 'hello' } });
    const limited = (await Promise.all(Array.from({ length: 21 }, many))).find(({ status }) => status === 429);
    const noes: [number, Answer | undefined][] = [
      [400, await api.ask('POST', `${IN_LANTERN}/commands/test.look`, { body: '{"input":' })],
      [401, await api.line.ask('GET', `${IN_AGENT}/artifacts/${PAGE}`)],
      [404, await api.press('test.nothing', {})],
      [404, await api.ask('GET', '/api/v1/no/such/address')],
      [429, limited],
      [502, await api.press('test.sketch', { text: 'hello' })],
    ];
    for (const [status, answer] of noes) {
      expect([answer?.status, answer && missing(answer)]).toEqual([status, []]);
    }
  });

  it('stand on an answer to an API key too', async () => {
    const api = await openApi();
    const headers = { ...AS_KEY, 'content-type': 'application/json' };
    const answer = await api.line.ask('POST', `${IN_LANTERN}/commands/test.look`, {
      headers,
      body: { input: { text: 'a' } },
    });
    expect([answer.status, missing(answer)]).toEqual([200, []]);
  });

  it("don't let a page that someone saved run as one of ours", async () => {
    const api = await openApi();
    const answer = await api.ask('GET', `${IN_AGENT}/artifacts/${PAGE}`);
    expect(answer.text).toBe('<h1>Plan</h1>');
    const canRun = /html|xml|svg|javascript/.test(textOf(answer, 'content-type'));
    const isHeld =
      /\bsandbox\b/.test(textOf(answer, 'content-security-policy')) ||
      textOf(answer, 'content-disposition').startsWith('attachment');
    expect({ canRun, isHeld }).not.toEqual({ canRun: true, isHeld: false });
  });
});
