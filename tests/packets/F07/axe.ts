// axe, as A11-5 asks for: every rule that it runs by itself, on what is in the room. We turn none of them off.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** One line for each place that axe finds: its rule, where, and in brackets what axe says about it. */
export const axeFaults = async (page: Page, where: string): Promise<string[]> => {
  const { violations } = await new AxeBuilder({ page }).include('#room').analyze();
  return violations.flatMap(({ id, nodes }) =>
    nodes.map(
      ({ target, failureSummary }) =>
        `${where}: axe ${id} at ${target.join(' ')} (${(failureSummary ?? '').replace(/\s+/g, ' ').trim()})`,
    ),
  );
};
