// Fault in packages/i18n/rules/join-sentences.ts (plusFaults, lines 51-59).
// + is flagged only when a t()/say() call ends immediately before it; wrapping the call in String(),
// in parentheses, or in a method such as .trim() glues words to a sentence and passes.
import { describe, expect, it } from 'vitest';
import { fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';

const GLUED: [what: string, code: string][] = [
  [
    'String(t(...)) + words',
    "export const Row = ({ t, name }: P) => <p>{String(t('tasks.sent')) + ' ' + name}</p>;",
  ],
  ['(t(...)) + words', "export const Row = ({ t, name }: P) => <p>{(t('tasks.sent')) + ' ' + name}</p>;"],
  ['t(...).trim() + words', "export const Row = ({ t, name }: P) => <p>{t('tasks.sent').trim() + name}</p>;"],
];

describe('sentenceFaults missed wrapped + joins (I18-4)', () => {
  it.each(GLUED)('catches %s', async (_, code) => {
    const faults = (await rulesOf()).sentenceFaults({ [WEB]: fileWith(code) });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${WEB}:\\d+\\b`));
  });
});
