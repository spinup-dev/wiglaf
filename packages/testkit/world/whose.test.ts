import { expect, test } from 'vitest';
import { momentOf } from './clock.ts';
import { makeLanternWorld } from './index.ts';
import { lookAs, type Owned, own, type Viewer } from './whose.ts';

const DEV: Viewer = { name: 'Dev', place: 'admin' };
const LINA: Viewer = { name: 'Lina', place: 'member' };
const KABIR: Viewer = { name: 'Kabir', place: 'invited' };
const all = {
  one: own(['Dev'], [{ id: 'a', says: 'for Dev' }]),
  two: [
    { whose: { right: 'manage' }, it: { id: 'b', usd: 5, uses: ['a', 'b'], best: 'a' } },
    { whose: 'team', it: { id: 'b', uses: ['a', 'b'], best: 'a' } },
  ] satisfies Owned<object>[],
};

test('a person gets the first of each that they may see, and no id of anything else', () => {
  expect(lookAs(DEV, all)).toEqual({ one: [{ id: 'a', says: 'for Dev' }], two: [all.two[0]?.it] });
  expect(lookAs(LINA, all)).toEqual({ one: [], two: [{ id: 'b', uses: ['b'] }] });
  expect(lookAs(KABIR, all)).toEqual({ one: [], two: [] });
});

test('two things with one address are a mistake', () => {
  const twice = { one: own('team', [{ ref: 'item://a/b/c' }, { ref: 'item://a/b/c' }]) };
  expect(() => lookAs(DEV, twice)).toThrow('item://a/b/c');
});

test('whoever holds the invitation sees who invites and into what, and nothing else', () => {
  for (const as of [null, 'Kabir', 'Kabir Sen']) {
    const { workspace, people, invitations, items, usage, billing, phones, moreRuns, ...rest } = makeLanternWorld({
      as,
    });
    expect([workspace.name, people.length, invitations.length]).toEqual(['Lantern Events', 3, 1]);
    expect(people.every(({ email, spentUsd }) => email === '' && spentUsd === undefined)).toBe(true);
    expect([usage.models.usd, billing.seats, moreRuns, phones, Object.keys(items).length]).toEqual([0, 1, 0, {}, 3]);
    expect(Object.entries(rest).filter(([, list]) => (Array.isArray(list) ? list.length > 0 : list !== null))).toEqual(
      [],
    );
  }
});

test('the two tables of Meera’s question come from her mail, so nobody else has them', () => {
  const tables = (as: string) =>
    makeLanternWorld({ at: momentOf('14:15'), as }).bases.flatMap((base) => base.tables.map(({ id }) => id));
  const hers = tables('Meera').filter((id) => !tables('Dev').includes(id));
  expect(hers).toEqual(['budget_split', 'unanswered']);
});

test('a file is there for the others from the minute after Meera shared it', () => {
  const sees = (time: string, as: string) =>
    makeLanternWorld({ at: momentOf(time), as }).files.some(({ title }) => title === 'Venue comparison');
  expect([sees('08:56', 'Meera'), sees('08:56', 'Dev'), sees('08:57', 'Dev')]).toEqual([true, false, true]);
});

test('a member sees what they spent, and not what the others did', () => {
  const spent = (as: string) => makeLanternWorld({ as }).people.filter((one) => one.spentUsd !== undefined).length;
  expect(['Meera', 'Dev', 'Lina'].map(spent)).toEqual([3, 3, 1]);
});
