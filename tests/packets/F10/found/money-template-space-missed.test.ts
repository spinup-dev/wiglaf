// Fault in packages/i18n/rules/code-sentences.ts (MONEY_TEMPLATE, line 12).
// The rule only matches `$${`, so a dollar sign and space in a template literal (`$ ${d}`) builds an
// amount by hand and passes.
import { describe, expect, it } from 'vitest';
import { fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';

describe('sentenceFaults missed template amounts (I18-4)', () => {
  it('catches a dollar sign and space before a template place', async () => {
    const code = `export const p = (d: number) => \`$ \${d}\`;`;
    const faults = (await rulesOf()).sentenceFaults({ [WEB]: fileWith(code) });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${WEB}:\\d+\\b`));
  });
});
