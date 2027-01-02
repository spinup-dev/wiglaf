// Fault in packages/i18n/domain/format.ts (clockParts, line 52).
// Filtering literals with /^[:.]$/ drops locales whose hour/minute separator is not ":" or ".",
// such as fr-CA ("9 h 10 a.m."), gluing the hour and minute into "910 a.m.".
import { describe, expect, it } from 'vitest';
import type { Line } from '../../../../contracts/protocol/ids.ts';
import { MORNING, type Reader } from '../built.ts';
import { copyWith, once } from '../copy.ts';

const WORDS = { at: '{{at, hour}}' };
const copy = once(() =>
  copyWith({ 'packages/blocks/badges': { en: WORDS, hi: WORDS, 'fr-CA': WORDS } }, ['en', 'hi', 'fr-CA']),
);

describe('clockParts locale separator fault', () => {
  it('keeps the separator between hour and minute for fr-CA', async () => {
    const reader: Reader = { language: 'fr-CA', timeZone: 'Asia/Kolkata' };
    const line: Line = { say: 'badges.at', with: { at: { at: MORNING } } };
    const shown = (await copy().words()).say(line, reader);
    expect(shown).not.toContain('910');
    expect(shown).toMatch(/9\D+10/);
  });
});
