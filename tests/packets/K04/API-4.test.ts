// API-4 Errors carry a code from errors.ts and no inside details. And a key that's sent in comes out nowhere.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ERROR_STATUS, type ErrorCode } from '../../../packages/protocol/src/index.ts';
import type { ApiNeeds } from './built.ts';
import type { Answer } from './http.ts';
import { fail } from './people.ts';
import { ALL_COMMANDS, type Entry, failing, ONE_FOR_EACH } from './registry.ts';
import { codeOf, fieldOf, IN_AGENT, IN_LANTERN, type RouteCase, routeCases } from './routes.ts';
import { type Api, makeWorld, openApi, PAGE, PLANTED_KEY, type World } from './world.ts';

// ---------------------------------------------------------------- what may never be in an answer
const INSIDE = [
  'Error: relation "connections" does not exist',
  '    at Pool.query (/srv/app/node_modules/pg/lib/pool.js:45:11)',
  `SELECT enc_secret FROM connections WHERE token = '${PLANTED_KEY}'`,
].join('\n');
const MARKS = [
  'node_modules',
  '/srv/',
  'pool.js',
  'at Pool',
  'SELECT',
  'enc_secret',
  'does not exist',
  PLANTED_KEY,
  'sk-or',
];
const MAY_SAY = ['code', 'retryAt', 'current', 'approvalId', 'replacedBy', 'cap'];
const leaks = (answer: Answer): string[] => {
  const all = `${JSON.stringify(answer.headers)}\n${answer.text}`;
  return MARKS.filter((mark) => all.includes(mark));
};
/** What's wrong with a refusal, in words. */
const faultsOf = (answer: Answer): string[] => {
  if (answer.status < 400) return leaks(answer);
  const error = fieldOf(answer, 'error');
  const code = codeOf(answer) as ErrorCode;
  return [
    ...leaks(answer),
    ...(code in ERROR_STATUS ? [] : [`no code of errors.ts: ${answer.text.slice(0, 80)}`]),
    ...(ERROR_STATUS[code] === answer.status ? [] : [`${code} with ${answer.status}`]),
    ...Object.keys(answer.json ?? {}).filter((name) => name !== 'error'),
    ...Object.keys(error ?? {}).filter((name) => !MAY_SAY.includes(name)),
  ];
};

// ---------------------------------------------------------------- breaking the doors, one at a time
type Way = 'throws' | 'refuses';
const broken = (way: Way) => async (): Promise<unknown> => {
  if (way === 'refuses') return fail('INTERNAL', INSIDE);
  throw Object.assign(new Error(INSIDE), { query: INSIDE, path: '/srv/app', code: '42P01' });
};
const filesDown =
  (...names: string[]) =>
  (needs: ApiNeeds, down: () => Promise<unknown>): void => {
    const { files } = needs;
    const faults = Object.fromEntries(names.map((name) => [name, down]));
    needs.files = (...who) => ({ ...files(...who), ...faults });
  };
/** Each door, how to break it, and a route on which that has to show. */
const DOORS: [string, RouteCase['name'], (needs: ApiNeeds, down: () => Promise<unknown>) => void][] = [
  ['sessions.caller', 'a message', ({ sessions }, down) => Object.assign(sessions, { caller: down })],
  ['access.require', 'a message', ({ access }, down) => Object.assign(access, { require: down })],
  ['actors.send', 'a message', ({ actors }, down) => Object.assign(actors, { send: down })],
  ['ownAgent', 'a command', (needs, down) => Object.assign(needs, { ownAgent: down })],
  ['files.upload', 'an upload', filesDown('upload')],
  ['files.get and read', 'a file', filesDown('get', 'read')],
  ['files.save', 'saving a file', filesDown('save')],
  ['vault.begin', 'signing in to an app', ({ vault }, down) => Object.assign(vault, { begin: down })],
];
/** These give no Result, so they can only throw. */
const THROWERS: typeof DOORS = [
  ['actors.run', 'a command', ({ actors }, down) => Object.assign(actors, { run: down })],
  ['signToken', 'a token for actors', (needs, down) => Object.assign(needs, { signToken: down })],
  ['keys.claim', 'an upload', ({ keys }, down) => Object.assign(keys, { claim: down })],
];
/** An API whose doors still work, what can be asked of it, and a switch that breaks one. */
const opened = async () => {
  const world = makeWorld();
  const api = await openApi(world);
  return { api, needs: world.needs, cases: await routeCases(api) };
};
const askAll = async (api: Api, cases: RouteCase[]): Promise<Map<string, Answer>> => {
  const answers = new Map<string, Answer>();
  for (const { name, method, path, sent } of cases) answers.set(name, await api.ask(method, path, sent));
  return answers;
};
const expectClean = (answers: Map<string, Answer>, mustShow: string): void => {
  for (const [name, answer] of answers) expect([name, faultsOf(answer)]).toEqual([name, []]);
  expect([answers.get(mustShow)?.status, codeOf(answers.get(mustShow) as Answer)]).toEqual([500, 'INTERNAL']);
};

describe('API-4 a door that fails tells nothing of the inside', () => {
  it.each([...DOORS, ...THROWERS])('%s throws', async (_, route, breaks) => {
    const { api, needs, cases } = await opened();
    breaks(needs, broken('throws'));
    expectClean(await askAll(api, cases), route);
  });

  it.each(DOORS)('%s refuses, with a detail', async (_, route, breaks) => {
    const { api, needs, cases } = await opened();
    breaks(needs, broken('refuses'));
    expectClean(await askAll(api, cases), route);
  });

  it.each(['throws', 'refuses'] as const)('vault.finish %s, and the person still comes back to us', async (way) => {
    const { api, needs, cases } = await opened();
    Object.assign(needs.vault, { finish: broken(way) });
    const answer = (await askAll(api, cases)).get('the way back from an app') as Answer;
    expect(leaks(answer)).toEqual([]);
    expect([302, 500]).toContain(answer.status);
    if (answer.status === 500) expect(faultsOf(answer)).toEqual([]);
  });

  it('what has no answer of its own: the registry, keeping an answer, cleaning a line for the log', async () => {
    const world = makeWorld([...ONE_FOR_EACH, failing(ONE_FOR_EACH[0] as Entry)]);
    const api = await openApi(world);
    const cases = await routeCases(api);
    const now = () => {
      throw new Error(INSIDE);
    };
    Object.assign(world.needs.bus, { list: now });
    Object.assign(world.needs.keys, { finish: broken('throws'), forget: broken('throws') });
    Object.assign(world.needs.redactor, { clean: now });
    for (const [name, answer] of await askAll(api, cases)) expect([name, faultsOf(answer)]).toEqual([name, []]);
  });
});

describe('API-4 what a refusal may say', () => {
  it('every code of errors.ts comes with its own status, and without its detail', async () => {
    const codes = (Object.keys(ERROR_STATUS) as ErrorCode[]).filter((code) => code !== 'NEEDS_YES');
    let next: ErrorCode = 'INTERNAL';
    const api = await openApi(makeWorld([failing(ONE_FOR_EACH[2] as Entry, () => fail(next, INSIDE))]));
    for (next of codes) {
      const answer = await api.press('test.mend', { text: 'hello' });
      expect([next, answer.status, answer.json]).toEqual([next, ERROR_STATUS[next], { error: { code: next } }]);
    }
  });

  it('what the person needs stays: when to try again, whose limit it was, and what is there now', async () => {
    const more = { retryAt: 1798861260000, cap: 'person' as const };
    const entry = failing(ONE_FOR_EACH[2] as Entry, () => ({
      ok: false,
      error: { code: 'BUDGET_CAP_REACHED', detail: INSIDE, ...more },
    }));
    const api = await openApi(makeWorld([entry]));
    const capped = await api.press('test.mend', { text: 'hello' });
    expect([capped.status, capped.json]).toEqual([402, { error: { code: 'BUDGET_CAP_REACHED', ...more } }]);
    const late = await api.ask('PUT', `${IN_AGENT}/artifacts/${PAGE}`, {
      headers: { 'if-match': `"${'0'.repeat(64)}"`, 'content-type': 'text/html' },
      body: '<h1>Mine</h1>',
    });
    expect([late.status, late.json]).toEqual([
      409,
      { error: { code: 'CONFLICT', current: { hash: expect.stringMatching(/^[0-9a-f]{64}$/) } } },
    ]);
  });

  it('a failure can be found in the log, with its key taken out', async () => {
    const world = makeWorld();
    const api = await openApi(world);
    Object.assign(world.needs.actors, { send: broken('refuses') });
    await api.ask('POST', `${IN_AGENT}/turns`, { body: { text: 'hello' } });
    const log = JSON.stringify(world.log);
    expect(log).toContain('pool.js');
    expect(log).not.toContain(PLANTED_KEY);
  });
});

describe('API-4 a key that a person sends in', () => {
  /** It looks like nothing, so nobody can find it in a text afterwards. It must never get there. */
  const PASSPHRASE = 'plum harbour seventeen';
  const printed: string[] = [];
  const listen = (): void => {
    printed.length = 0;
    for (const stream of [process.stdout, process.stderr]) {
      vi.spyOn(stream, 'write').mockImplementation((piece) => printed.push(String(piece)) > 0);
    }
    for (const name of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, name).mockImplementation((...words) => void printed.push(words.map(String).join(' ')));
    }
  };
  afterEach(() => void vi.restoreAllMocks());
  const sign = (secret: string) => ({ kind: 'oidc', issuer: 'https://id.example', config: {}, secret, required: true });
  const add = (key: string) => ({ provider: 'openrouter', key, shared: false });
  /** Right input, and every way in which it can be refused. */
  const everyWay = async (api: Api, secret: string): Promise<Answer[]> => {
    const command = (id: string) => `${IN_LANTERN}/commands/${id}`;
    const raw = (body: string) => api.ask('POST', command('models.add_key'), { body });
    return [
      await api.press('models.add_key', add(secret)),
      await api.press('company.set_sign_in', sign(secret)),
      await api.press('models.add_key', { ...add(secret), [secret]: 1 }),
      await api.press('models.add_key', { ...add(secret), provider: { secret } }),
      await api.press('company.set_sign_in', sign(secret), { as: 'kiran' }),
      await api.press('models.lost_key', add(secret)),
      await raw(`{"input":{"key":"${secret}`),
      await raw(`${secret}`),
    ];
  };
  const expectNowhere = (world: World, answers: Answer[], secret: string): void => {
    // JSON.parse quotes the first 10 letters of what it can't read.
    const parts = [secret, secret.slice(0, 8), secret.slice(-8)];
    const seen = (text: string) => parts.filter((part) => text.includes(part));
    for (const { text, headers } of answers) expect(seen(text + JSON.stringify(headers))).toEqual([]);
    expect(seen(JSON.stringify(world.log))).toEqual([]);
    expect(seen(printed.join('\n'))).toEqual([]);
  };

  it.each([PASSPHRASE, PLANTED_KEY])('%s is in no answer, no log line and nothing that is printed', async (secret) => {
    const world = makeWorld(ALL_COMMANDS);
    const api = await openApi(world);
    listen();
    const answers = await everyWay(api, secret);
    expect(answers.map(({ status }) => status)).toEqual([200, 202, 400, 400, 403, 404, 400, 400]);
    expectNowhere(world, answers, secret);
    expect(JSON.stringify(await Promise.all([...world.keys.rows.values()].map(({ done }) => done)))).not.toContain(
      secret,
    );
  });

  it('also when what runs the command breaks with the key in its words', async () => {
    const shout = (input: unknown): never => {
      throw new Error(`cannot save ${JSON.stringify(input)}`);
    };
    const world = makeWorld(
      ALL_COMMANDS.map((entry) => (entry.id === 'models.add_key' ? failing(entry, shout) : entry)),
    );
    const api = await openApi(world);
    listen();
    const answer = await api.press('models.add_key', add(PLANTED_KEY));
    expect([answer.status, faultsOf(answer)]).toEqual([500, []]);
    expectNowhere(world, [answer], PLANTED_KEY);
  });
});
