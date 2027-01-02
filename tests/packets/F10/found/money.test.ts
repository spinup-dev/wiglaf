// Faults in packages/i18n/domain/format.ts (formatAmount, lines 18-26).
// 1. Appending "-IN" to a language that already has a region tag (e.g. pt-BR, en-US, hi-IN) throws RangeError.
// 2. Checking Number.isInteger before rounding leaves ".00" on amounts like 19.999 and "-$0" / "-$0.00" on negative zero.
// 3. Hardcoding 2 fraction digits breaks 0-decimal currencies (JPY) and 3-decimal currencies (KWD).
import { describe, expect, it } from 'vitest';
import type { Line } from '../../../../contracts/protocol/ids.ts';
import { DANA, MEERA, type Reader } from '../built.ts';
import { copyWith, once } from '../copy.ts';

const EN = { costs: 'It costs {{total}}.' };
const HI = { costs: 'दाम {{total}} है।' };
const PT_BR = { costs: 'Custa {{total}}.' };
const copy = once(() =>
  copyWith({ 'packages/blocks/badges': { en: EN, hi: HI, 'pt-BR': PT_BR } }, ['en', 'hi', 'pt-BR']),
);

const costs = async (amount: number, currency: string, reader: Reader = DANA): Promise<string> => {
  const line: Line = { say: 'badges.costs', with: { total: { amount, currency } } };
  return (await copy().words()).say(line, reader);
};

describe('formatAmount faults', () => {
  it('formats INR for a language tag that already carries a region (pt-BR, en-US, hi-IN)', async () => {
    const pt = await costs(185_000, 'INR', { language: 'pt-BR', timeZone: 'America/Sao_Paulo' });
    expect(pt).toContain('₹');
    expect(pt).toContain('185');

    const enUs = await costs(185_000, 'INR', { language: 'en-US', timeZone: 'America/New_York' });
    expect(enUs).toBe('It costs ₹1,85,000.');

    const hiIn = await costs(185_000, 'INR', { language: 'hi-IN', timeZone: 'Asia/Kolkata' });
    expect(hiIn).toBe('दाम ₹1,85,000 है।');
  });

  it('never renders negative zero or .00 when an amount rounds to a whole number', async () => {
    expect(await costs(-0, 'USD', DANA)).toBe('It costs $0.');
    expect(await costs(-0.001, 'USD', DANA)).toBe('It costs $0.');
    expect(await costs(-0.004, 'INR', MEERA)).toBe('दाम ₹0 है।');
    expect(await costs(19.999, 'USD', DANA)).toBe('It costs $20.');
    expect(await costs(1.001, 'USD', DANA)).toBe('It costs $1.');
  });

  it('respects ISO 4217 minor units for 0-decimal (JPY) and 3-decimal (KWD) currencies', async () => {
    expect(await costs(1.84, 'JPY', DANA)).toBe('It costs ¥2.');
    expect(await costs(1.234, 'KWD', DANA)).toMatch(/1\.234/);
  });
});
