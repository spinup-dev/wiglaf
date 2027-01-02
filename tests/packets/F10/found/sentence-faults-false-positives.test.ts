// Faults in packages/i18n/rules/code-sentences.ts (joinFault, line 51) and word-files.ts (pluralBases, lines 68-73).
// 1. joinFault matches ")\s*\+" anywhere on a line with t(), falsely flagging arithmetic inside t()'s arguments.
// 2. pluralBases treats any key ending in _one/_other as a plural base even without {{count}} or sibling plural forms.
import { describe, expect, it } from 'vitest';
import { type Files, fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';
const EN = 'packages/blocks/tasks/words/en.json';
const HI = 'packages/blocks/tasks/words/hi.json';
const faultsIn = async (files: Files): Promise<string[]> => (await rulesOf()).sentenceFaults(files);

describe('sentenceFaults false positives (I18-4)', () => {
  it('allows arithmetic inside the values passed to t()', async () => {
    const code = "export const Row = ({ t, n }: Props) => <p>{t('tasks.left', { count: Math.max(0, n) + 1 })}</p>;";
    expect(await faultsIn({ [WEB]: fileWith(code) })).toEqual([]);
  });

  it('allows non-plural word entries whose key happens to end in _one or _other', async () => {
    const en = JSON.stringify({ step_one: 'Start', kind_other: 'Other' });
    const hi = JSON.stringify({ step_one: 'शुरू', kind_other: 'अन्य' });
    expect(await faultsIn({ [EN]: fileWith(en), [HI]: fileWith(hi) })).toEqual([]);
  });
});
