// API-8 The limits hold, and say when to try again: each at its number and one over.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type AtOnce, type Counted, HERE, type Limits, MIDDLEWARE, notBuilt, openLimits } from './built.ts';
import type { Answer } from './http.ts';
import { agentOf, type Name, NORTHGATE } from './people.ts';
import { codeOf, fieldOf, fileOf, IN_LANTERN, PNG } from './routes.ts';
import { type Api, HOUR, MINUTE, makeWorld, openApi } from './world.ts';

const DAY = 24 * HOUR;
const retryAt = (answer: Answer): number =>
  Number((fieldOf(answer, 'error') as { retryAt?: number } | undefined)?.retryAt);
type Doing = (api: Api, as: Name, key?: string) => Promise<Answer>;
const press =
  (...ids: string[]): Doing =>
  (api, as) =>
    api.press(ids[api.reached.length % ids.length] ?? '', { text: 'hello' }, { as });
const message: Doing = (api, as, key) =>
  api.ask('POST', `${IN_LANTERN}/agents/${agentOf(as)}/turns`, {
    as,
    body: { text: 'hello' },
    ...(key && { headers: { 'idempotency-key': key } }),
  });
const upload: Doing = (api, as) =>
  api.ask('POST', `${IN_LANTERN}/uploads`, { as, ...fileOf('logo.png', 'image/png', PNG) });

type Limited = { name: string; most: number; over: number; doing: Doing; good: number[] };
const ROWS: Limited[] = [
  { name: 'messages', most: 20, over: MINUTE, doing: message, good: [202] },
  { name: 'commands that read', most: 300, over: MINUTE, doing: press('test.look'), good: [200] },
  {
    ...{ name: 'commands that change, whatever they change', most: 60, over: MINUTE },
    ...{ doing: press('test.mend', 'test.sketch', 'test.post'), good: [200, 202] },
  },
  { name: 'uploads', most: 60, over: HOUR, doing: upload, good: [201] },
];

describe.each(ROWS)('API-8 $name', ({ most, over, doing, good }) => {
  const fill = async (api: Api, as: Name = 'meera'): Promise<void> => {
    const statuses: number[] = [];
    for (let i = 0; i < most; i++) statuses.push((await doing(api, as)).status);
    expect(statuses.filter((status) => !good.includes(status))).toEqual([]);
  };

  it(`${most} go through, and one more gives 429 with the time to try again`, async () => {
    const api = await openApi();
    await fill(api);
    const refused = await doing(api, 'meera');
    expect([refused.status, codeOf(refused)]).toEqual([429, 'RATE_LIMITED']);
    const at = retryAt(refused);
    api.clock.advance(over - 1);
    expect((await doing(api, 'meera')).status).toBe(429);
    expect(at - api.clock.now()).toBeGreaterThan(0);
    expect(at - api.clock.now()).toBeLessThanOrEqual(1000);
    api.clock.advance(at - api.clock.now());
    expect(good).toContain((await doing(api, 'meera')).status);
  });

  it('a colleague in the same workspace has all of their own', async () => {
    const api = await openApi();
    await fill(api);
    await fill(api, 'kiran');
    expect((await doing(api, 'kiran')).status).toBe(429);
  });
});

describe('API-8 what a limit counts', () => {
  it('a person, also across their workspaces', async () => {
    const api = await openApi();
    const there = `/api/v1/workspaces/${NORTHGATE}/agents/${agentOf('meera', NORTHGATE)}/turns`;
    for (let i = 0; i < 20; i++) expect((await message(api, 'meera')).status).toBe(202);
    expect((await api.ask('POST', there, { body: { text: 'hello' } })).status).toBe(429);
  });

  it('each kind for itself: after 20 messages, reading and changing go on', async () => {
    const api = await openApi();
    for (let i = 0; i < 21; i++) await message(api, 'meera');
    expect((await press('test.look')(api, 'meera')).status).toBe(200);
    expect((await press('test.mend')(api, 'meera')).status).toBe(200);
  });

  it('at most 20 messages in any minute, also over the edge of one', async () => {
    const api = await openApi();
    for (let i = 0; i < 20; i++) await message(api, 'meera');
    api.clock.advance(2000);
    expect((await message(api, 'meera')).status).toBe(429);
    expect(api.turns).toHaveLength(20);
  });

  it('a press that was refused goes through later with the same key, once', async () => {
    const api = await openApi();
    for (let i = 0; i < 20; i++) await message(api, 'meera');
    const refused = await message(api, 'meera', 'kept-by-the-client');
    expect(refused.status).toBe(429);
    api.clock.advance(retryAt(refused) - api.clock.now());
    expect((await message(api, 'meera', 'kept-by-the-client')).status).toBe(202);
    expect((await message(api, 'meera', 'kept-by-the-client')).status).toBe(202);
    expect(api.turns).toHaveLength(21);
  });
});

describe('API-8 the one counter and the one file', () => {
  const open = async (): Promise<{ limits: Limits; clock: ReturnType<typeof makeWorld>['clock'] }> => {
    const { clock } = makeWorld();
    return { limits: (await openLimits())({ clock }), clock };
  };
  const COUNTED: [Counted, number, number][] = [
    ['messages', 20, MINUTE],
    ['reads', 300, MINUTE],
    ['changes', 60, MINUTE],
    ['uploads', 60, HOUR],
    ['speech', 60, HOUR],
    ['api_key_calls', 120, MINUTE],
    ['chat_app_messages', 30, MINUTE],
    ['free_workspaces', 5, DAY],
  ];
  it.each(COUNTED)('%s: %d, and no more until the first is old', async (limit, most, over) => {
    const { limits, clock } = await open();
    for (let i = 0; i < most; i++) expect((await limits.take(limit, 'one')).ok).toBe(true);
    const refused = await limits.take(limit, 'one');
    expect(refused).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED', retryAt: expect.any(Number) } });
    expect((await limits.take(limit, 'another')).ok).toBe(true);
    clock.advance(over - 1);
    expect((await limits.take(limit, 'one')).ok).toBe(false);
    clock.advance(1001);
    expect((await limits.take(limit, 'one')).ok).toBe(true);
  });

  const AT_ONCE: [AtOnce, number][] = [
    ['tasks_on_free', 3],
    ['tasks_on_paid', 10],
    ['sockets', 20],
  ];
  it.each(AT_ONCE)('%s: %d at the same time', async (limit, most) => {
    const { limits } = await open();
    expect((await limits.fits(limit, 0)).ok).toBe(true);
    expect((await limits.fits(limit, most - 1)).ok).toBe(true);
    expect(await limits.fits(limit, most)).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED' } });
  });

  it('limits.json has every number of the table', () => {
    const path = join(HERE, MIDDLEWARE, 'limits.json');
    if (!existsSync(path)) throw notBuilt(`There is no ${MIDDLEWARE}/limits.json`);
    const numbers = (value: unknown): unknown[] =>
      typeof value === 'object' && value !== null ? Object.values(value).flatMap(numbers) : [value];
    const found = numbers(JSON.parse(readFileSync(path, 'utf8')));
    expect(found).toEqual(expect.arrayContaining([20, 300, 60, 3, 10, 120, 30, 5]));
  });
});
