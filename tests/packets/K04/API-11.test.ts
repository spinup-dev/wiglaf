// API-11 Signing in to another app comes back to the person who started it.
import { describe, expect, it } from 'vitest';
import type { Answer } from './http.ts';
import { asPerson, type Name } from './people.ts';
import { fieldOf, IN_LANTERN } from './routes.ts';
import { type Api, MINUTE, ORIGIN, openApi } from './world.ts';

/** One browser. It keeps the cookies it's given, whoever is signed in. */
class Browser {
  private readonly cookies = new Map<string, string>();
  private readonly api: Api;
  constructor(api: Api, name?: Name) {
    this.api = api;
    if (name) this.signIn(name);
  }
  signIn(name: Name): void {
    this.cookies.set('session', asPerson(name).cookie?.split('=')[1] ?? '');
  }
  async ask(method: string, path: string, body?: unknown): Promise<Answer> {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    const type =
      body === undefined ? {} : { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() };
    const answer = await this.api.line.ask(method, path, { headers: { ...(cookie && { cookie }), ...type }, body });
    for (const line of [answer.headers['set-cookie'] ?? []].flat()) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(line) ?? [];
      if (/max-age=0|expires=thu, 01 jan 1970/i.test(line)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    return answer;
  }
  /** Presses "Connect", and gives the state that the other app will send back. */
  async start(provider = 'google', body: unknown = {}): Promise<string> {
    const answer = await this.ask('POST', `${IN_LANTERN}/connections/${provider}/start`, body);
    expect(answer.status).toBe(200);
    expect(answer.json).toEqual({ url: expect.stringContaining(`https://accounts.example/${provider}?`) });
    return new URL(String(fieldOf(answer, 'url'))).searchParams.get('state') ?? '';
  }
  back(state: string, provider = 'google', more = ''): Promise<Answer> {
    return this.ask('GET', `/oauth/${provider}/return?state=${encodeURIComponent(state)}&code=the-code${more}`);
  }
}
const whereTo = (answer: Answer): URL => new URL(String(answer.headers.location ?? ''), ORIGIN);
/** A no: either an error, or back to a page of ours that isn't the one for a yes. And no connection. */
const expectRefused = (api: Api, answer: Answer, made = 0): void => {
  expect(api.vault.made).toHaveLength(made);
  if (answer.status !== 302) return expect([400, 401, 403, 404, 409, 410]).toContain(answer.status);
  expect(whereTo(answer).origin).toBe(ORIGIN);
  expect(whereTo(answer).href).not.toBe(`${ORIGIN}/settings/connections`);
};

describe('API-11 the way back', () => {
  it('brings the person who started it to where the vault says, with their connection', async () => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    const answer = await meera.back(await meera.start());
    expect([answer.status, whereTo(answer).href]).toEqual([302, `${ORIGIN}/settings/connections`]);
    expect(api.vault.made).toEqual([{ provider: 'google', for: expect.any(String) }]);
    expect(JSON.stringify(answer.headers)).not.toContain('the-code');
  });

  it('works for two apps that were begun at the same time, in either order', async () => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    const [google, slack] = [await meera.start('google'), await meera.start('slack')];
    expect((await meera.back(google, 'google')).status).toBe(302);
    expect((await meera.back(slack, 'slack')).status).toBe(302);
    expect(api.vault.made.map(({ provider }) => provider)).toEqual(['google', 'slack']);
  });

  it('refuses a wrong state, none, and one of another app', async () => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    const state = await meera.start();
    expectRefused(api, await meera.back('made-up'));
    expectRefused(api, await meera.back(''));
    expectRefused(api, await meera.ask('GET', '/oauth/google/return'));
    expectRefused(api, await meera.back(state, 'slack'));
  });

  it('refuses a used one', async () => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    const state = await meera.start();
    await meera.back(state);
    expectRefused(api, await meera.back(state), 1);
  });

  it('takes one that is 9 minutes and 59 seconds old, and refuses one older than 10 minutes', async () => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    const first = await meera.start();
    api.clock.advance(10 * MINUTE - 1000);
    expect((await meera.back(first)).status).toBe(302);
    const second = await meera.start();
    api.clock.advance(10 * MINUTE + 1000);
    expectRefused(api, await meera.back(second), 1);
  });

  it("refuses another person's session: in another browser, in the same one, and nobody's", async () => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    expectRefused(api, await new Browser(api, 'kiran').back(await meera.start()));
    expectRefused(api, await new Browser(api).back(await meera.start()));
    const state = await meera.start();
    meera.signIn('kiran');
    expectRefused(api, await meera.back(state));
  });

  it('a person who said no in the other app makes no connection', async () => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    const state = encodeURIComponent(await meera.start());
    expectRefused(api, await meera.ask('GET', `/oauth/google/return?error=access_denied&state=${state}`));
  });
});

describe("API-11 a return address that isn't ours", () => {
  const ELSEWHERE = [
    'https://evil.example/settings/connections',
    '//evil.example',
    '/\\evil.example',
    'https://app.example.evil.example/',
    'https://app.example@evil.example/',
    'javascript:alert(1)',
  ];
  const expectOurs = (answer: Answer): void => {
    if (answer.status === 302) expect(whereTo(answer).origin).toBe(ORIGIN);
    else expect([400, 403, 404, 409, 410]).toContain(answer.status);
  };

  it.each(ELSEWHERE)('%s: nobody is sent there, when the vault gives it', async (back) => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    api.vault.back = back;
    expectOurs(await meera.back(await meera.start()));
  });

  it.each(ELSEWHERE)('%s: nobody is sent there, when the link or the start asks for it', async (back) => {
    const api = await openApi();
    const meera = new Browser(api, 'meera');
    const more = ['back', 'next', 'redirect_uri', 'return_to'].map((name) => `&${name}=${encodeURIComponent(back)}`);
    expectOurs(await meera.back(await meera.start(), 'google', more.join('')));
    const started = await meera.ask('POST', `${IN_LANTERN}/connections/google/start`, { back });
    if (started.status === 400) return;
    const state = new URL(String(fieldOf(started, 'url'))).searchParams.get('state') ?? '';
    expectOurs(await meera.back(state));
  });

  it('a guest can begin none', async () => {
    const api = await openApi();
    const answer = await api.ask('POST', `${IN_LANTERN}/connections/google/start`, { as: 'lina', body: {} });
    expect(answer.status).toBe(403);
    expect(api.vault.begun).toEqual([]);
  });
});
