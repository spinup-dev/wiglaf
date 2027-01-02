// Fault in packages/i18n/domain/format.ts (formatDay, line 44; clockParts/formatHour, lines 20 and 113).
// Number.isFinite lets a finite timestamp beyond Date's range (±8.64e15) through to Intl.DateTimeFormat,
// whose format() throws RangeError: Invalid time value instead of showing nothing.
import { describe, expect, it } from 'vitest';
import type { Line } from '../../../../contracts/protocol/ids.ts';
import { DANA } from '../built.ts';
import { copyWith, once } from '../copy.ts';

const WORDS = { on: 'On {{at, day}}', at: 'At {{at, hour}}' };
const copy = once(() => copyWith({ 'packages/blocks/badges': { en: WORDS, hi: WORDS } }));
const say = async (line: Line): Promise<string> => (await copy().words()).say(line, DANA);

describe('timestamps beyond the Date range', () => {
  it('shows nothing instead of throwing for finite timestamps outside ±8.64e15', async () => {
    for (const at of [9e15, -9e15]) {
      const day = await say({ say: 'badges.on', with: { at: { at } } });
      expect(day).not.toMatch(/NaN|Invalid/);
      const hour = await say({ say: 'badges.at', with: { at: { at } } });
      expect(hour).not.toMatch(/NaN|Invalid/);
    }
  });
});
