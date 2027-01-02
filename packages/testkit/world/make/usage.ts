import type { Billing, Millis, UsageMonth } from '../../../protocol/src/index.ts';
import { momentOf, spanOf } from '../clock.ts';
import { helperId, userId } from '../ids.ts';
import type { Story } from '../story.ts';

const GB = 1_000_000_000;
export const bytesOf = (text: string): number => {
  const [, number] = /^([\d.]+) GB$/.exec(text) ?? [];
  if (number === undefined) throw new Error(`The story has a size nobody can read: "${text}"`);
  return Math.round(Number(number) * GB);
};

const makeDays = (story: Story, at: Millis): UsageMonth['days'] => {
  const { columns, rows } = story.spend.last28days;
  const names = columns.slice(1);
  return rows
    .filter(([day]) => momentOf(day) <= at)
    .map(([day, ...usd]) => ({ day, by: names.map((name, i) => ({ helperId: helperId(name), usd: usd[i] ?? 0 })) }));
};

/** January, as it stood at 9:10. The story has no other minute of it: "the left bar always shows the 9:10 state". */
export const makeUsage = (story: Story, at: Millis): UsageMonth => {
  const { spend, billing } = story;
  const { planHolds, used } = billing;
  return {
    month: '2027-01',
    resetsAt: momentOf(spend.resets),
    models: { usd: spend.month, cap: spend.monthLimit, ownKeysUsd: 0 },
    today: { usd: spend.today, cap: spend.dayLimit },
    taskCap: spend.taskLimit,
    privateMessages: { used: used.privateMessages, cap: planHolds.privateMessages },
    computerMs: { used: spanOf(used.computers), cap: spanOf(planHolds.computers), stop: spanOf(spend.computers[1]) },
    browserMs: { used: spanOf(used.browsers), cap: spanOf(planHolds.browsers), stop: spanOf(spend.browsers[1]) },
    storageBytes: { used: bytesOf(used.files), cap: bytesOf(planHolds.files) },
    madeApps: { used: Object.values(story.files).filter(({ kind }) => kind === 'site').length, cap: null },
    days: makeDays(story, at),
    people: spend.byPerson.map(([name, usd, cap]) => ({ id: userId(name), usd, cap })),
  };
};

/** What each colleague spent is "only for an owner or an admin". */
export const withoutPeople = ({ people: _, ...usage }: UsageMonth): UsageMonth => usage;

const PLANS = ['free', 'pro', 'team', 'company'] as const;
export const planOf = (name: string): Billing['plan'] => {
  const plan = PLANS.find((known) => known === name.toLowerCase());
  if (!plan) throw new Error(`The story has a plan that isn't one of ours: "${name}"`);
  return plan;
};

export const makeBilling = ({ billing }: Story): Billing => {
  const tries = planOf(billing.trying[0]);
  if (tries === 'free') throw new Error('Nobody tries the free plan');
  return {
    plan: planOf(billing.plan),
    seats: billing.people,
    seatsUsed: billing.people,
    renewsAt: momentOf(billing.next[0]),
    status: 'trialing',
    monthUsd: billing.each * billing.people,
    card: { lastFour: billing.card },
    receipts: billing.paid.map(([day, usd]) => ({ at: momentOf(day), usd, url: '' })),
    trial: { plan: tries, endsAt: momentOf(billing.trying[1]) },
  };
};

/** The plan and its places, which everyone sees. The card, the receipts and the price are left out. */
export const withoutMoney = ({ plan, seats, seatsUsed, status, trial }: Billing): Billing => ({
  plan,
  seats,
  seatsUsed,
  status,
  monthUsd: 0,
  receipts: [],
  ...(trial ? { trial } : {}),
});
