// API-5 A page of results is at most 100, with a cursor.
import { describe, expect, it } from 'vitest';
import type { Result } from '../../../packages/protocol/src/index.ts';
import { fail, ok } from './people.ts';
import { ALL_COMMANDS, type Entry } from './registry.ts';
import { fieldOf } from './routes.ts';
import { ALL_IDS, chanceFrom, inputFor, shapeOf } from './samples.ts';
import { type Api, MINUTE, makeWorld, openApi } from './world.ts';

const MOST = 100;
type Row = { id: string; name: string };
type Ask = { cursor?: string; limit?: number };

/** A block that gives as many as it's asked for, and all of them when nobody says how many. The newest stand first. */
class Bases {
  rows: Row[] = [];
  add(n: number): void {
    for (let i = 0; i < n; i++) this.rows.unshift({ id: `base-${this.rows.length + 1}`, name: 'Customers' });
  }
  private readonly cursorOf = (row: Row): string => `${Buffer.from(`after ${row.id}?>`).toString('base64')}+/=`;
  page(input: unknown): Result<unknown> {
    const { cursor, limit = Number.POSITIVE_INFINITY } = input as Ask;
    const from = cursor === undefined ? 0 : this.rows.findIndex((row) => this.cursorOf(row) === cursor) + 1;
    if (!(limit >= 1) || (cursor !== undefined && !from)) return fail('BAD_INPUT');
    const rows = this.rows.slice(from, from + limit);
    const last = rows.at(-1);
    const isMore = last !== undefined && from + rows.length < this.rows.length;
    return ok({ rows, ...(isMore && { cursor: this.cursorOf(last) }) });
  }
}
const open = async (): Promise<{ api: Api; bases: Bases }> => {
  const bases = new Bases();
  bases.add(250);
  const entries = ALL_COMMANDS.map(
    (entry): Entry => (entry.id === 'records.bases' ? { ...entry, answer: (input) => bases.page(input) } : entry),
  );
  return { api: await openApi(makeWorld(entries)), bases };
};
const pageOf = async (api: Api, input: Ask) => {
  const answer = await api.press('records.bases', input);
  return { status: answer.status, page: fieldOf(answer, 'output') as { rows: Row[]; cursor?: string } };
};

describe('API-5 a page', () => {
  it.each([
    ['without a limit', undefined],
    ['of 100', 100],
    ['of 7', 7],
  ])('%s: new rows added while paging are neither doubled nor skipped', async (_, limit) => {
    const { api, bases } = await open();
    const before = bases.rows.map(({ id }) => id);
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const { status, page } = await pageOf(api, { ...(cursor && { cursor }), ...(limit && { limit }) });
      expect(status).toBe(200);
      expect(page.rows.length).toBeLessThanOrEqual(Math.min(limit ?? MOST, MOST));
      seen.push(...page.rows.map(({ id }) => id));
      ({ cursor } = page);
      bases.add(3);
      api.clock.advance(MINUTE);
    } while (cursor && seen.length < 1000);
    expect(seen).toEqual(before);
  });

  it.each([101, 5000, 1e9])('of %d is refused, or shorter with a cursor that leaves nobody out', async (limit) => {
    const { api, bases } = await open();
    const first = await pageOf(api, { limit });
    if (first.status === 400) return;
    expect(first.status).toBe(200);
    expect(first.page.rows.length).toBeLessThanOrEqual(MOST);
    const second = await pageOf(api, { limit, cursor: first.page.cursor ?? 'none' });
    const ids = [...first.page.rows, ...second.page.rows].map(({ id }) => id);
    expect(ids).toEqual(bases.rows.slice(0, ids.length).map(({ id }) => id));
  });

  it('with a cursor nobody gave is refused, and a limit that makes no sense gives no more than a page', async () => {
    const { api } = await open();
    expect((await pageOf(api, { cursor: 'made up' })).status).toBe(400);
    for (const limit of [0, -5, 2.5]) {
      const { status, page } = await pageOf(api, { limit });
      expect([limit, status === 400 || page.rows.length <= MOST]).toEqual([limit, true]);
    }
  });

  it('every command that gives pages is asked for 100 at most, and nothing else of its input changes', async () => {
    const { api } = await open();
    const paged = ALL_IDS.filter((id) => {
      const { properties = {} } = shapeOf(id, 'input');
      return 'cursor' in properties && 'limit' in properties;
    });
    expect(paged.length).toBeGreaterThan(10);
    const tries = paged.flatMap((id) => [undefined, 100, 101].map((limit) => ({ id, limit })));
    for (const { id, limit } of tries) {
      const { limit: _, cursor: __, ...rest } = inputFor(id, chanceFrom(5)) as Record<string, unknown>;
      api.reached.length = 0;
      api.clock.advance(MINUTE);
      const { status } = await api.press(id, { ...rest, ...(limit && { limit }) });
      if (status === 400 && limit === 101) continue;
      expect([id, limit, status]).toEqual([id, limit, 200]);
      const { limit: asked, ...others } = (api.reached[0]?.input ?? {}) as Ask;
      expect([id, others]).toEqual([id, rest]);
      expect([id, limit, Number(asked) >= 1 && Number(asked) <= MOST]).toEqual([id, limit, true]);
    }
  });
});
