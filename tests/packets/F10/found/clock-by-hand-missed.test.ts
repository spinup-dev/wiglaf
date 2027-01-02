// Fault in packages/i18n/rules/code-sentences.ts (CLOCK_CALL/formatFault, line 29).
// getHours/getMinutes/getDate are reported only when the line also has + or a backtick, so dates and
// hours displayed straight from those methods in JSX pass the rule.
import { describe, expect, it } from 'vitest';
import { fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';

const HIDDEN: [what: string, code: string][] = [
  [
    'an hour glued with a colon in JSX',
    'export const Row = ({ at }: P) => <time>{at.getHours()}:{at.getMinutes()}</time>;',
  ],
  ['a day of the month shown raw in JSX', 'export const Row = ({ d }: P) => <p>{d.getDate()}</p>;'],
];

describe('sentenceFaults missed hand-made hours and dates (I18-4)', () => {
  it.each(HIDDEN)('catches %s', async (_, code) => {
    const faults = (await rulesOf()).sentenceFaults({ [WEB]: fileWith(code) });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${WEB}:\\d+\\b`));
  });
});
