// Fault in packages/testkit/world/query/settings.ts ('usage.month', 'billing.get') and make/usage.ts.
// Rules: contracts/protocol/commands-settings.ts says of UsageMonth.people "only for an owner or an admin", and
// RIGHTS.billing in contracts/protocol/policy.ts is the owner's alone (SPEC.md 5.1). Lina is a member, Dev an admin.
import { describe, expect, it } from 'vitest';
import { RIGHTS } from '../../../../packages/protocol/src/index.ts';
import { ask, COLLEAGUES, worldAt } from './ask.ts';

describe('money, asked by someone without the right', () => {
  it('tells a member nothing of what each colleague spent', () => {
    expect(ask(worldAt('09:10', 'Lina'), 'usage.month', {}).people).toBeUndefined();
  });

  it.each(COLLEAGUES)('shows %s no card and no receipts', (as) => {
    expect(RIGHTS.billing).toMatchObject({ admin: 'no', member: 'no' });
    const world = worldAt('09:10', as);
    let shown: unknown;
    try {
      shown = ask(world, 'billing.get', {});
    } catch {
      shown = undefined;
    }
    expect(shown).toBeUndefined();
  });
});
