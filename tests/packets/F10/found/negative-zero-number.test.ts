// Fault in packages/i18n/domain/format.ts (formatNumber, line 40).
// Only exact -0 is normalised to 0; a small negative number such as -1e-7 rounds to "-0" in
// Intl.NumberFormat and reaches the screen as "Total -0".
import { describe, expect, it } from 'vitest';
import type { Line } from '../../../../contracts/protocol/ids.ts';
import { DANA } from '../built.ts';
import { copyWith, once } from '../copy.ts';

const WORDS = { total: 'Total {{n}}' };
const copy = once(() => copyWith({ 'packages/blocks/badges': { en: WORDS, hi: WORDS } }));
const say = async (line: Line): Promise<string> => (await copy().words()).say(line, DANA);

describe('negative near-zero numbers', () => {
  it('never prints "-0" for a small negative number', async () => {
    expect(await say({ say: 'badges.total', with: { n: -1e-7 } })).toBe('Total 0');
    expect(await say({ say: 'badges.total', with: { n: -0.0001 } })).toBe('Total 0');
  });
});
