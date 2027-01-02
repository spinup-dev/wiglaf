// Fault in packages/i18n/rules/code-sentences.ts (INTL_CALL/formatFault, lines 13 and 26).
// Formatting outside packages/i18n passes when Intl is destructured first or when the Intl.xxx call is
// split across lines, because the rule only matches /Intl\.\w+/ within one line.
import { describe, expect, it } from 'vitest';
import { fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';

const HIDDEN: [what: string, code: string][] = [
  [
    'a destructured NumberFormat',
    "const { NumberFormat } = Intl;\nexport const x = (n: number) => new NumberFormat('en').format(n);",
  ],
  [
    'a NumberFormat call split across lines',
    "export const x = (n: number) => new Intl\n  .NumberFormat('en')\n  .format(n);",
  ],
];

describe('sentenceFaults missed Intl bypasses (I18-4)', () => {
  it.each(HIDDEN)('catches %s', async (_, code) => {
    const faults = (await rulesOf()).sentenceFaults({ [WEB]: fileWith(code) });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${WEB}:\\d+\\b`));
  });
});
