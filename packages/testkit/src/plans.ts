import plansFile from '../../billing/plans.json' with { type: 'json' };
import type { PlanLimits, Plans } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { expectFields } from './expect.ts';
import { WS } from './samples.ts';

export interface PlanOptions {
  /** Left out: the free one, whose limits are the lowest. */
  plan?: PlanLimits['plan'];
}

/** The row of packages/billing/plans.json, which is the only place for prices and limits. */
export const limitsOf = ({ plan = 'free' }: PlanOptions): PlanLimits => {
  const row = (plansFile.plans as readonly PlanLimits[]).find((one) => one.plan === plan);
  if (!row) throw new Error(`plans.json has no plan ${plan}`);
  return structuredClone(row);
};

export const fakePlans = (options: PlanOptions = {}): Plans => ({
  limits: async () => limitsOf(options),
  changed: async () => {},
});

export const plansSuite: PortSuite<Plans> = async (make) => {
  const plans = await make();
  const limits = await plans.limits(WS);
  expectFields(limits, limitsOf({ plan: limits.plan }), 'Plans.limits must say what plans.json says');
  await plans.changed(WS);
};
