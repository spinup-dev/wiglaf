// Faults in packages/testkit/world/query: what was asked for is passed over, and the answer is wrong without a word.
// Rules: the inputs in contracts/protocol (commands-settings.ts, commands-make.ts). A live screen asks with the same ones.
import { describe, expect, it } from 'vitest';
import { ask, momentAt, worldAt } from './ask.ts';

const world = worldAt('09:10', 'Meera');

describe('filters', () => {
  // settings.ts ('activity.page'): `day` isn't read, so it gives the whole log.
  it('gives the log of the day that was asked for', () => {
    const { rows } = ask(world, 'activity.page', { day: '2027-01-04' });
    const from = momentAt('2027-01-04T00:00');
    expect(rows).toHaveLength(3);
    expect(rows.every(({ at }) => at >= from && at < momentAt('00:00'))).toBe(true);
  });

  // settings.ts ('usage.month'): `month` isn't read, so December's answer is January's $9.40.
  it('doesn’t give January’s spending as December’s', () => {
    let month: string | undefined;
    try {
      month = ask(world, 'usage.month', { month: '2026-12' }).month;
    } catch {
      month = undefined;
    }
    expect(month).not.toBe('2027-01');
  });

  // things.ts ('library.list'): "me" is every person, so Lina's whiteboard is Meera's and Meera's sheet is Lina's.
  it.each(['Meera', 'Lina'])('gives %s her own files and nobody else’s for “me”', (as) => {
    const { rows } = ask(worldAt('09:10', as), 'library.list', { from: 'me' });
    expect(rows.filter(({ madeBy }) => madeBy !== as).map(({ title }) => title)).toEqual([]);
  });

  // things.ts (TESTS.less): a date is text in this table, and Number('2026-12-13') is never less than anything.
  it('finds the invoice that was due before today', () => {
    const { rows } = ask(world, 'records.find', {
      baseId: 'base_customers' as never,
      table: 'invoices',
      query: { where: [{ field: 'due', is: 'less', value: '2027-01-05' }] },
    });
    expect(rows.map(({ values }) => values.name)).toEqual(['Sahyadri Tours']);
  });
});
