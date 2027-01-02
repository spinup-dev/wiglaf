// Things tried on packages/i18n that held up. Kept runnable so regressions are caught.
import { describe, expect, it } from 'vitest';
import type { Line } from '../../../../contracts/protocol/ids.ts';
import { DANA, MEERA, MORNING, type Reader } from '../built.ts';
import { copyWith, once } from '../copy.ts';

const EN = {
  hello: 'Hello {{name}}',
  onlyEn: 'English fallback only',
  total: 'Total {{n}}',
  left_one: '{{count}} task left',
  left_other: '{{count}} tasks left',
  costs: 'It costs {{total}}',
  on: 'On {{at, day}}',
  at: 'At {{at, hour}}',
};
const HI = {
  hello: 'नमस्ते {{name}}',
  total: 'कुल {{n}}',
  left_one: 'बस {{count}} काम बाकी',
  left_other: '{{count}} काम बाकी',
  costs: 'दाम {{total}} है',
  on: '{{at, day}} को',
  at: '{{at, hour}} पर',
};
const AR = {
  hello: 'مرحبا {{name}}',
  left_zero: 'لا مهام ({{count}})',
  left_one: 'مهمة واحدة ({{count}})',
  left_two: 'مهمتان ({{count}})',
  left_few: '{{count}} مهام',
  left_many: '{{count}} مهمة',
  left_other: '{{count}} مهمة أخرى',
  costs: 'التكلفة {{total}}',
  on: 'في {{at, day}}',
  at: 'الساعة {{at, hour}}',
};
const JA = {
  hello: 'こんにちは {{name}}',
  left_other: '残り{{count}}件',
  costs: '{{total}}です',
  on: '{{at, day}}',
  at: '{{at, hour}}',
};
const BN = {
  hello: 'নমস্কার {{name}}',
  left_one: '{{count}}টি কাজ বাকি',
  left_other: '{{count}}টি কাজ বাকি',
  costs: 'দাম {{total}}',
  on: '{{at, day}}',
  at: '{{at, hour}}',
};

const copy = once(() =>
  copyWith({ 'packages/blocks/badges': { en: EN, hi: HI, ar: AR, ja: JA, bn: BN } }, ['en', 'hi', 'ar', 'ja', 'bn']),
);
const say = async (line: Line, reader: Reader = DANA): Promise<string> => (await copy().words()).say(line, reader);

describe('F10 checks that held', () => {
  it('formats English vs Hindi digits and grouping, plus Bengali native digits', async () => {
    expect(await say({ say: 'badges.left', with: { count: 1_234_567 } }, DANA)).toBe('1,234,567 tasks left');
    expect(await say({ say: 'badges.left', with: { count: 1_234_567 } }, MEERA)).toBe('12,34,567 काम बाकी');
    expect(await say({ say: 'badges.costs', with: { total: { amount: -185_000, currency: 'INR' } } }, DANA)).toBe(
      'It costs -₹1,85,000',
    );
    expect(await say({ say: 'badges.costs', with: { total: { amount: -185_000, currency: 'INR' } } }, MEERA)).toBe(
      'दाम -₹1,85,000 है',
    );
    expect(
      await say({ say: 'badges.left', with: { count: 1_234_567 } }, { language: 'bn', timeZone: 'Asia/Kolkata' }),
    ).toBe('১২,৩৪,৫৬৭টি কাজ বাকি');
  });

  it('handles plurals across 0, 1, 2, many, negative, fractional, 6-form Arabic and 1-form Japanese', async () => {
    const ar: Reader = { language: 'ar', timeZone: 'UTC' };
    const ja: Reader = { language: 'ja', timeZone: 'Asia/Tokyo' };
    expect(await say({ say: 'badges.left', with: { count: 0 } }, DANA)).toBe('0 tasks left');
    expect(await say({ say: 'badges.left', with: { count: 0 } }, MEERA)).toBe('बस 0 काम बाकी');
    expect(await say({ say: 'badges.left', with: { count: 0.5 } }, MEERA)).toBe('बस 0.5 काम बाकी');
    expect(await say({ say: 'badges.left', with: { count: -1 } }, DANA)).toBe('-1 task left');
    expect(await say({ say: 'badges.left', with: { count: 1.5 } }, DANA)).toBe('1.5 tasks left');

    expect(await say({ say: 'badges.left', with: { count: 0 } }, ar)).toBe('لا مهام (0)');
    expect(await say({ say: 'badges.left', with: { count: 1 } }, ar)).toBe('مهمة واحدة (1)');
    expect(await say({ say: 'badges.left', with: { count: 2 } }, ar)).toBe('مهمتان (2)');
    expect(await say({ say: 'badges.left', with: { count: 3 } }, ar)).toBe('3 مهام');
    expect(await say({ say: 'badges.left', with: { count: 11 } }, ar)).toBe('11 مهمة');
    expect(await say({ say: 'badges.left', with: { count: 100 } }, ar)).toBe('100 مهمة أخرى');
    expect(await say({ say: 'badges.left', with: { count: 1 } }, ja)).toBe('残り1件');
  });

  it('handles unusual time zones, Southern Hemisphere and 30-min DST, and Hindi day-part boundaries', async () => {
    const lordHowe: Reader = { language: 'en', timeZone: 'Australia/Lord_Howe' };
    expect(await say({ say: 'badges.at', with: { at: { at: Date.UTC(2027, 9, 2, 15, 29) } } }, lordHowe)).toMatch(
      /^At 1:59\sAM$/,
    );
    expect(await say({ say: 'badges.at', with: { at: { at: Date.UTC(2027, 9, 2, 15, 30) } } }, lordHowe)).toMatch(
      /^At 2:30\sAM$/,
    );

    const sydney: Reader = { language: 'en', timeZone: 'Australia/Sydney' };
    expect(await say({ say: 'badges.at', with: { at: { at: Date.UTC(2027, 3, 3, 15, 30) } } }, sydney)).toMatch(
      /^At 2:30\sAM$/,
    );
    expect(await say({ say: 'badges.at', with: { at: { at: Date.UTC(2027, 3, 3, 16, 30) } } }, sydney)).toMatch(
      /^At 2:30\sAM$/,
    );

    const kiritimati: Reader = { language: 'en', timeZone: 'Pacific/Kiritimati' };
    expect(await say({ say: 'badges.on', with: { at: { at: Date.UTC(2027, 0, 5, 11, 0) } } }, kiritimati)).toBe(
      'On Jan 6',
    );

    const istMidnight = Date.UTC(2027, 0, 4, 18, 30);
    const bounds: [number, string][] = [
      [0, 'रात 12:00 पर'],
      [4 * 60 + 59, 'रात 4:59 पर'],
      [5 * 60, 'सुबह 5:00 पर'],
      [11 * 60 + 59, 'सुबह 11:59 पर'],
      [12 * 60, 'दोपहर 12:00 पर'],
      [15 * 60 + 59, 'दोपहर 3:59 पर'],
      [16 * 60, 'शाम 4:00 पर'],
      [19 * 60 + 59, 'शाम 7:59 पर'],
      [20 * 60, 'रात 8:00 पर'],
      [23 * 60 + 59, 'रात 11:59 पर'],
    ];
    for (const [minutes, expected] of bounds) {
      expect(await say({ say: 'badges.at', with: { at: { at: istMidnight + minutes * 60_000 } } }, MEERA)).toBe(
        expected,
      );
    }
  });

  it('handles month-end, leap-day, and year-rollover dates across time zones', async () => {
    expect(await say({ say: 'badges.on', with: { at: { at: Date.UTC(2027, 0, 31, 4, 30) } } }, DANA)).toBe('On Jan 30');
    expect(await say({ say: 'badges.on', with: { at: { at: Date.UTC(2027, 0, 31, 18, 30) } } }, MEERA)).toBe(
      '1 फ़र॰ को',
    );
    expect(await say({ say: 'badges.on', with: { at: { at: Date.UTC(2027, 1, 28, 18, 30) } } }, MEERA)).toBe(
      '1 मार्च को',
    );
    expect(await say({ say: 'badges.on', with: { at: { at: Date.UTC(2028, 1, 28, 18, 30) } } }, MEERA)).toBe(
      '29 फ़र॰ को',
    );
    expect(await say({ say: 'badges.on', with: { at: { at: Date.UTC(2028, 2, 1, 4, 30) } } }, DANA)).toBe('On Feb 29');
    expect(await say({ say: 'badges.on', with: { at: { at: Date.UTC(2027, 11, 31, 18, 30) } } }, MEERA)).toBe(
      '1 जन॰ को',
    );
    expect(await say({ say: 'badges.on', with: { at: { at: Date.UTC(2027, 0, 1, 4, 30) } } }, DANA)).toBe('On Dec 31');
  });

  it('falls back cleanly for missing entries and missing placeholder values', async () => {
    expect(await say({ say: 'badges.onlyEn' }, MEERA)).toBe('English fallback only');
    expect(await say({ say: 'badges.missing' }, DANA)).toBe('badges.missing');
    expect(await say({ say: 'badges.hello' }, DANA)).toBe('Hello ');
  });

  it('switches languages cleanly across alternating and concurrent calls', async () => {
    const words = await copy().words();
    const readers: Reader[] = [
      DANA,
      MEERA,
      { language: 'ar', timeZone: 'UTC' },
      { language: 'ja', timeZone: 'Asia/Tokyo' },
      DANA,
      MEERA,
    ];
    const line: Line = { say: 'badges.hello', with: { name: 'Meera' } };
    const out = await Promise.all(readers.map((reader) => Promise.resolve(words.say(line, reader))));
    expect(out).toEqual(['Hello Meera', 'नमस्ते Meera', 'مرحبا Meera', 'こんにちは Meera', 'Hello Meera', 'नमस्ते Meera']);
    expect(words.sayError({ code: 'NOT_FOUND', detail: 'secret' }, DANA)).not.toBe(
      words.sayError({ code: 'NOT_FOUND', detail: 'secret' }, MEERA),
    );
    expect(words.say({ say: 'badges.at', with: { at: { at: MORNING } } }, DANA)).toMatch(/^At 10:40\sPM$/);
  });

  it('formats huge numbers cleanly in English and Hindi', async () => {
    expect(await say({ say: 'badges.left', with: { count: 1e15 } }, DANA)).toBe('1,000,000,000,000,000 tasks left');
    expect(await say({ say: 'badges.left', with: { count: 1e15 } }, MEERA)).toBe('1,00,00,00,00,00,00,000 काम बाकी');
    expect(await say({ say: 'badges.left', with: { count: Number.MAX_SAFE_INTEGER } }, DANA)).toBe(
      '9,007,199,254,740,991 tasks left',
    );
    expect(await say({ say: 'badges.left', with: { count: Number.MAX_SAFE_INTEGER } }, MEERA)).toBe(
      '9,00,71,99,25,47,40,991 काम बाकी',
    );
    expect(await say({ say: 'badges.total', with: { n: 1e21 } }, MEERA)).toBe('कुल 1,00,00,00,00,00,00,00,00,00,000');
    expect(await say({ say: 'badges.costs', with: { total: { amount: 1e15, currency: 'INR' } } }, DANA)).toBe(
      'It costs ₹1,00,00,00,00,00,00,000',
    );
  });
});
