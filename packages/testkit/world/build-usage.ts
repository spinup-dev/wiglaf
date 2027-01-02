// The month's usage and the billing card, from story.spend and story.billing.
import type { Billing, UsageMonth } from '../../../protocol/src/index.ts';
import { arr, num, obj, section, str } from './story.ts';
import { parseStoryTime } from './time.ts';
import { helperIdOf } from './build-people.ts';

const HOUR = 3_600_000;
const MINUTE = 60_000;
const GB = 1_000_000_000;

const HELPER_COLUMN = ['Scout', 'Fixer', 'Ledger', 'Quill'];

export const buildUsage = (): UsageMonth => {
  const spend = obj(section('spend'));
  const last28 = obj(spend.last28days);
  const rows = arr(last28.rows);
  return {
    month: '2027-01',
    resetsAt: parseStoryTime(str(spend.resets, '2027-02-01')),
    models: { usd: num(spend.month, 9.4), cap: num(spend.monthLimit, 20), ownKeysUsd: 0 },
    today: { usd: num(spend.today, 1.84), cap: num(spend.dayLimit, 5) },
    taskCap: num(spend.taskLimit, 2),
    privateMessages: { used: 412, cap: 9000 },
    computerMs: { used: 70 * MINUTE, cap: 60 * HOUR },
    browserMs: { used: 12 * MINUTE, cap: 15 * HOUR },
    storageBytes: { used: Math.round(7.4 * GB), cap: 50 * GB },
    madeApps: { used: 1, cap: null },
    days: rows.map((row) => {
      const cells = row as (string | number)[];
      return {
        day: String(cells[0] ?? ''),
        by: HELPER_COLUMN.map((name, i) => ({
          helperId: helperIdOf(name) as UsageMonth['days'][number]['by'][number]['helperId'],
          usd: Number(cells[i + 1] ?? 0),
        })),
      };
    }),
  };
};

export const buildBilling = (): Billing => {
  const billing = obj(section('billing'));
  const paid = arr(billing.paid);
  const trying = arr(billing.trying);
  const next = arr(billing.next);
  const people = num(billing.people, 3);
  const each = num(billing.each, 20);
  return {
    plan: 'team',
    seats: people,
    seatsUsed: people,
    ...(next[0] ? { renewsAt: parseStoryTime(str(next[0])) } : {}),
    status: 'trialing',
    monthUsd: each * people,
    ...(str(billing.card) ? { card: { lastFour: str(billing.card) } } : {}),
    receipts: paid.map((row) => {
      const [at, usd] = row as [string, number];
      return { at: parseStoryTime(at), usd: Number(usd), url: '' };
    }),
    ...(trying[0]
      ? { trial: { plan: String(trying[0]).toLowerCase() as 'company', endsAt: parseStoryTime(String(trying[1])) } }
      : {}),
  };
};
