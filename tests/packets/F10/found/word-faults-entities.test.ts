// Fault in packages/i18n/rules/words.ts (hasLetter/addText, lines 7 and 46-48).
// HTML entities that render punctuation or spacing alone (&nbsp;, &mdash;, &gt;, &hellip;, &times;)
// still spell letters in the source, so wordFaults flags them as hardcoded text.
import { describe, expect, it } from 'vitest';
import { fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';

const HONEST: [what: string, code: string][] = [
  ['a non-breaking space', 'export const Row = () => <p>{1}&nbsp;</p>;'],
  [
    'an em dash between two entries',
    "export const Row = ({ t }: P) => <p><span>{t('tasks.a')}</span> &mdash; <span>{t('tasks.b')}</span></p>;",
  ],
  ['a greater-than sign', 'export const Row = () => <p>1 &gt; 0</p>;'],
  ['an ellipsis after an entry', "export const Row = ({ t }: P) => <p>{t('tasks.a')}&hellip;</p>;"],
  ['a multiplication sign', 'export const Row = () => <p>2 &times; 3</p>;'],
];

describe('wordFaults HTML entity false positives (I18-1)', () => {
  it.each(HONEST)('lets %s through', async (_, code) => {
    expect((await rulesOf()).wordFaults({ [WEB]: fileWith(code) })).toEqual([]);
  });
});
