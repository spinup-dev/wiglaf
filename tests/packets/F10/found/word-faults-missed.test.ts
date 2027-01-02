// Faults in packages/i18n/rules/tsx.ts (parseChildren, lines 135-143) and packages/i18n/rules/word-files.ts (readWordFile, lines 24-34).
// 1. wordFaults never parses JSX nested inside { ... } expressions, so conditional renders and .map() lists bypass I18-1.
// 2. readWordFile swallows JSON.parse errors and returns empty entries, so malformed word files with banned words pass silently.
import { describe, expect, it } from 'vitest';
import { fileWith, LINE } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';
const EN = 'packages/blocks/tasks/words/en.json';
const faultsIn = async (file: string, text: string): Promise<string[]> =>
  (await rulesOf()).wordFaults({ [file]: text });

const MISSED_JSX: [what: string, line: string][] = [
  ['conditional && element', 'export const Row = ({ ok }: Props) => <div>{ok && <p>Send this email?</p>}</div>;'],
  [
    'ternary branch elements',
    'export const Row = ({ ok }: Props) => <div>{ok ? <span>Yes</span> : <span>No</span>}</div>;',
  ],
  [
    'mapped list items',
    'export const Row = ({ xs }: Props) => <ul>{xs.map((x) => <li key={x}>Delete item</li>)}</ul>;',
  ],
  ['nested fragment in expression', 'export const Row = ({ ok }: Props) => <div>{ok && <>Send this email?</>}</div>;'],
];

describe('wordFaults missed cases (I18-1)', () => {
  it.each(MISSED_JSX)('catches hardcoded text in %s', async (_, line) => {
    const faults = await faultsIn(WEB, fileWith(line));
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${WEB}:${LINE}\\b`));
  });

  it('flags a malformed word file instead of silently passing banned words', async () => {
    const broken = '{\n  "over": "Your token ended",\n}\n';
    const faults = await faultsIn(EN, broken);
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${EN}:`));
  });
});
