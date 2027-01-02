// Fault in packages/i18n/rules/word-files.ts (readWordFile/flatten, lines 16-25 and 42).
// Non-string leaves (numbers, booleans, arrays) are silently dropped, so a malformed word file passes
// both wordFaults and sentenceFaults with no fault at all (and pnpm gen drops the key too).
import { describe, expect, it } from 'vitest';
import { fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const EN = 'packages/blocks/tasks/words/en.json';
const HI = 'packages/blocks/tasks/words/hi.json';

describe('non-string values in word files', () => {
  it('wordFaults flags a number value in a word file', async () => {
    const rules = await rulesOf();
    const faults = rules.wordFaults({
      [EN]: fileWith('{"hello": 42}'),
      [HI]: fileWith('{"hello": "नमस्ते"}'),
    });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${EN}:`));
  });

  it('sentenceFaults flags an array value in a word file', async () => {
    const rules = await rulesOf();
    const faults = rules.sentenceFaults({
      [EN]: fileWith('{"hello": ["Send"]}'),
      [HI]: fileWith('{"hello": ["भेजें"]}'),
    });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${EN}:`));
  });
});
