import type {
  Budget,
  CountedKind,
  ErrorCode,
  Hold,
  Millis,
  PlanLimits,
  ReservationId,
  Result,
  SpendFor,
  Spent,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, MINUTE, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { limitsOf, type PlanOptions } from './plans.ts';
import { AGENT, USER } from './samples.ts';

/** One line of `usage_ledger`. */
export type Spending = Readonly<SpendFor & Spent & { paidBy: 'house' | 'person' | 'team'; at: Millis }>;
export interface FakeBudget extends Budget {
  /** What was spent, in order. */
  readonly ledger: readonly Spending[];
}
type Held = { what: SpendFor; usd: number; at: Millis; until: Millis; state: 'held' | 'settled' | 'freed' };

const HOLD_LASTS = 15 * MINUTE;
const KOLKATA = 330 * MINUTE;
/** '2027-01-05', in the zone of the sample workspace. */
const dayOf = (at: Millis): string => new Date(at + KOLKATA).toISOString().slice(0, 10);
const monthOf = (at: Millis): string => dayOf(at).slice(0, 7);
/** Sums of cents in binary are a hair off. */
const isOver = (usd: number, cap: number | null): boolean => cap !== null && usd > cap + 1e-9;

/** The money of one workspace: what is held and what is spent, against the plan. */
class Money {
  readonly ledger: Spending[] = [];
  readonly #holds = new Map<ReservationId, Held>();
  readonly #limits: PlanLimits;
  readonly #now: () => Millis;

  constructor(limits: PlanLimits, now: () => Millis) {
    this.#limits = limits;
    this.#now = now;
  }

  #sum(wanted: (what: SpendFor, at: Millis) => boolean): number {
    const open = [...this.#holds.values()].filter(({ state, until }) => state === 'held' && until > this.#now());
    const held = open.filter(({ what, at }) => wanted(what, at)).map(({ usd }) => usd);
    const spent = this.ledger.filter((line) => line.paidBy === 'house' && wanted(line, line.at)).map(({ usd }) => usd);
    return [...held, ...spent].reduce((sum, usd) => sum + usd, 0);
  }

  /** The task, the person, the day and the month, in this order. The first one that's full says so. */
  #full({ taskId, personId }: SpendFor, usd: number): Result<void> {
    const { taskUsd, dayUsd, monthUsd, aPerson } = this.#limits;
    const [now, isTheirs] = [this.#now(), (what: SpendFor) => !aPerson || what.personId === personId];
    if (taskId !== undefined && isOver(this.#sum((what) => what.taskId === taskId) + usd, taskUsd)) {
      return fail('BUDGET_CAP_REACHED', 'the task is full', { cap: 'task' });
    }
    if (isOver(this.#sum((what, at) => isTheirs(what) && dayOf(at) === dayOf(now)) + usd, dayUsd)) {
      return fail('LIMIT_DAY', 'the day is full');
    }
    if (isOver(this.#sum((what, at) => isTheirs(what) && monthOf(at) === monthOf(now)) + usd, monthUsd)) {
      return fail('BUDGET_CAP_REACHED', 'the month is full', { cap: 'month' });
    }
    return okVoid();
  }

  hold(what: SpendFor, usd: number): Result<Hold> {
    if (!(usd >= 0)) return fail('BAD_INPUT', `${usd} is no amount`);
    const room = this.#full(what, usd);
    if (!room.ok) return room;
    const id = `res-${this.#holds.size + 1}` as ReservationId;
    const at = this.#now();
    const held: Held = { what: { ...what }, usd, at, until: at + HOLD_LASTS, state: 'held' };
    this.#holds.set(id, held);
    return ok({
      id,
      settle: async (spent) => this.#settle(held, spent),
      extend: async () => this.#extend(held),
      free: async () => {
        if (held.state === 'held') held.state = 'freed';
      },
    });
  }

  /** Money that was really spent counts, also when its hold ran out meanwhile. */
  #settle(held: Held, spent: Spent): Result<void> {
    if (held.state !== 'held') return fail('CONFLICT', `the hold is ${held.state}`);
    held.state = 'settled';
    const isNew = this.write(held.what, { ...spent, paidBy: 'house' }, held.at);
    return isNew ? okVoid() : fail('CONFLICT', `${held.what.dedupeKey} is counted already`);
  }

  #extend(held: Held): Result<void> {
    if (held.state !== 'held') return fail('CONFLICT', `the hold is ${held.state}`);
    if (held.until <= this.#now()) return fail('EXPIRED', 'the hold ran out');
    held.until = this.#now() + HOLD_LASTS;
    return okVoid();
  }

  write(what: SpendFor, spent: Spent & Pick<Spending, 'paidBy'>, at = this.#now()): boolean {
    if (this.ledger.some(({ dedupeKey }) => dedupeKey === what.dedupeKey)) return false;
    this.ledger.push({ ...what, ...spent, at });
    return true;
  }
}

const COUNTED: Record<
  CountedKind,
  { limit: (plan: PlanLimits) => number | null; code: ErrorCode; isMonthly: boolean }
> = {
  private_messages: { limit: (plan) => plan.privateMessages, code: 'LIMIT_MESSAGES', isMonthly: true },
  computer_ms: { limit: (plan) => plan.computerMs, code: 'LIMIT_SANDBOX', isMonthly: true },
  browser_ms: { limit: (plan) => plan.browserMs, code: 'LIMIT_BROWSER', isMonthly: true },
  storage_bytes: { limit: (plan) => plan.storageBytes, code: 'LIMIT_STORAGE', isMonthly: false },
  made_apps: { limit: (plan) => plan.madeApps, code: 'LIMIT_APPS', isMonthly: false },
};

const counterOf = (plan: PlanLimits, now: () => Millis): Budget['takeUnits'] => {
  const used = new Map<string, number>();
  return async (kind, n) => {
    const { limit, code, isMonthly } = COUNTED[kind];
    const [most, key] = [limit(plan), isMonthly ? `${kind} ${monthOf(now())}` : kind];
    const next = (used.get(key) ?? 0) + n;
    if (n > 0 && most !== null && next > most) return fail(code, `${next} is over ${most}`);
    used.set(key, Math.max(0, next));
    return ok({ left: most === null ? null : Math.max(0, most - Math.max(0, next)) });
  };
};

/** One workspace with one person's counters. The limits are those of the plan, as in fakePlans() with the same `plan`. */
export const fakeBudget = (options: Timed & PlanOptions = {}): FakeBudget => {
  const plan = limitsOf(options);
  const now = nowOf(options);
  const money = new Money(plan, now);
  return {
    ledger: money.ledger,
    hold: async (what, usd) => money.hold(what, usd),
    within: async (what, usd, work) => {
      const held = money.hold(what, usd);
      if (!held.ok) return held;
      try {
        const { value, spent } = await work();
        const settled = await held.value.settle(spent);
        return settled.ok ? ok(value) : settled;
      } catch (error) {
        await held.value.free();
        throw error;
      }
    },
    takeUnits: counterOf(plan, now),
    recordOwnUse: async (what, spent) => {
      money.write(what, spent);
    },
  };
};

export const budgetSuite: PortSuite<Budget> = async (make) => {
  const budget = await make();
  const what: SpendFor = { personId: USER, agentId: AGENT, kind: 'llm', dedupeKey: 'suite-1' };
  const spent: Spent = { usd: 0.1, units: 1000, provider: 'fake' };
  const held = expectOk(await budget.hold(what, 0.25), 'Budget.hold');
  expectOk(await held.extend(), 'Hold.extend');
  expectOk(await held.settle(spent), 'Hold.settle');
  assert(!(await held.settle(spent)).ok, 'Hold.settle must refuse a second time');
  const freed = expectOk(await budget.hold({ ...what, dedupeKey: 'suite-2' }, 0.1), 'Budget.hold freed');
  await freed.free();
  assert(!(await freed.extend()).ok, 'Hold.extend must refuse after free()');
  const cheap = { value: 'done', spent: { ...spent, usd: 0.05 } };
  const ran = expectOk(await budget.within({ ...what, dedupeKey: 'suite-3' }, 0.2, async () => cheap), 'Budget.within');
  assert(ran === 'done', 'Budget.within must return the value of the work');
  const tooMuch = await budget.hold({ ...what, dedupeKey: 'suite-4' }, 1_000_000);
  assert(!tooMuch.ok, 'Budget.hold must refuse more than there is');
  expectOk(await budget.takeUnits('private_messages', 1), 'Budget.takeUnits');
  const all = await budget.takeUnits('storage_bytes', Number.MAX_SAFE_INTEGER);
  expectErr(all, 'LIMIT_STORAGE', 'Budget.takeUnits over the limit');
  await budget.recordOwnUse({ ...what, dedupeKey: 'suite-5' }, { ...spent, paidBy: 'person' });
};
