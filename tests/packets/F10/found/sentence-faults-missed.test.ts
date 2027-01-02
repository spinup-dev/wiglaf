// Faults in packages/i18n/rules/code-sentences.ts (lines 9, 25-65), tsx.ts (lines 135-143), and word-files.ts (lines 24-34).
// sentenceFaults misses:
// 1. Dollar amounts formatted in a template literal (`$${dollars}`).
// 2. Hours built by hand with + instead of a template literal (at.getHours() + ':' + at.getMinutes()).
// 3. Joined entries inside conditional/mapped JSX expressions.
// 4. Multiline array joins and multiline template literals joining entries.
// 5. Formatting calls hidden after a regex literal containing "/*" because stripComments mistakes it for a block comment.
// 6. Malformed JSON in word files silently returning [].
import { describe, expect, it } from 'vitest';
import { type Files, fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';
const EN = 'packages/blocks/tasks/words/en.json';
const HI = 'packages/blocks/tasks/words/hi.json';
const faultsIn = async (files: Files): Promise<string[]> => (await rulesOf()).sentenceFaults(files);

const MISSED_CODE: [what: string, code: string][] = [
  ['dollar amount in a template literal', 'export const price = (dollars: number) => `$${dollars}`;'],
  ['hour formatted with +', "export const hour = (at: Date) => at.getHours() + ':' + at.getMinutes();"],
  [
    'joined entries inside conditional JSX',
    "export const Row = ({ t, ok }: Props) => <div>{ok && <p>{t('tasks.sent')} {t('tasks.today')}</p>}</div>;",
  ],
  [
    'multiline array join of entries',
    "export const title = (t: T) => [\n  t('tasks.sent'),\n  t('tasks.today'),\n].join(' ');",
  ],
  [
    'multiline template joining entry and name',
    `export const title = (t: T, name: string) => \`\n  \${t('tasks.sentTo')} \${name}\n\`;`,
  ],
  [
    'Intl call after a regex literal containing /*',
    "export const r = /\\/*/;\nexport const fmt = new Intl.NumberFormat('en');\nexport const done = 1; /* end */",
  ],
];

describe('sentenceFaults missed cases (I18-4)', () => {
  it.each(MISSED_CODE)('catches %s', async (_, code) => {
    const faults = await faultsIn({ [WEB]: fileWith(code) });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${WEB}:`));
  });

  it('flags malformed JSON word files instead of returning zero faults', async () => {
    const faults = await faultsIn({ [EN]: '{ broken', [HI]: '{ broken' });
    expect(faults.length).toBeGreaterThan(0);
  });
});
