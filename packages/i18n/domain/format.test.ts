// The packet's own tests run on a copy of this package. These look at the functions where they stand.
import { describe, expect, it } from 'vitest';
import {
  clockParts,
  dayPartOf,
  formatAmount,
  formatDay,
  formatNumber,
  isTime,
  pluralCategories,
  pluralCategory,
  safeLocale,
  safeTimeZone,
} from './format.ts';

const MORNING = Date.UTC(2027, 0, 5, 3, 40);
const LAST = 8.64e15;
/** Intl parts some languages with spaces of its own. */
const plain = (text: string): string => text.replace(/\s/g, ' ');

describe('a language and a zone', () => {
  it.each([
    ['en', 'en'],
    ['HI-in', 'hi-IN'],
    ['hi_IN', 'hi-IN'],
    ['', 'en'],
    ['not a language', 'en'],
  ])('reads %j as %s', (given, wanted) => {
    expect(safeLocale(given)).toBe(wanted);
  });
  it('keeps a zone that is known, and takes UTC for one that is not', () => {
    expect(safeTimeZone('Asia/Kolkata')).toBe('Asia/Kolkata');
    expect(safeTimeZone('Mars/Olympus')).toBe('UTC');
  });
  it('knows the plural forms of each language', () => {
    expect(pluralCategories('en')).toEqual(expect.arrayContaining(['one', 'other']));
    expect(pluralCategories('ar')).toHaveLength(6);
    expect([pluralCategory('en', 0), pluralCategory('hi', 0)]).toEqual(['other', 'one']);
  });
});

describe('a number', () => {
  it.each([
    [1_234_567, 'en', '1,234,567'],
    [1_234_567, 'hi', '12,34,567'],
    [-2.5, 'en', '-2.5'],
    [-0.001, 'en', '-0.001'],
    [-0.0004, 'en', '0'],
    [-1e-7, 'hi', '0'],
    [-0, 'en', '0'],
    [Number.NaN, 'en', ''],
    [Number.NEGATIVE_INFINITY, 'en', ''],
  ])('writes %d in %s as %j', (value, language, wanted) => {
    expect(formatNumber(value, language)).toBe(wanted);
  });
});

describe('an amount', () => {
  it.each([
    [185_000, 'INR', 'en', '₹1,85,000'],
    [185_000, 'INR', 'en-US', '₹1,85,000'],
    [1_250, 'usd', 'en', '$1,250'],
    [2.5, 'USD', 'en', '$2.50'],
    [-2.5, 'USD', 'en', '-$2.50'],
    [0.005, 'USD', 'en', '$0.01'],
    [-0.005, 'USD', 'en', '-$0.01'],
    [-0.004, 'USD', 'en', '$0'],
    [-0.4, 'JPY', 'en', '¥0'],
    [Number.NaN, 'USD', 'en', ''],
    [5, 'no money', 'en', ''],
  ])('writes %d %s in %s as %j', (amount, currency, language, wanted) => {
    expect(plain(formatAmount({ amount, currency }, language))).toBe(wanted);
  });
});

describe('a day', () => {
  it.each([
    [0, true],
    [LAST, true],
    [-LAST, true],
    [LAST + 1, false],
    [-LAST - 1, false],
    [9e15, false],
    [Number.NaN, false],
    [Number.POSITIVE_INFINITY, false],
  ])('%d is a time: %s', (at, wanted) => {
    expect(isTime(at)).toBe(wanted);
    expect(formatDay(at, 'en', 'UTC') !== '').toBe(wanted);
  });
  it('is the day of the zone, in the words of the language', () => {
    expect(formatDay(MORNING, 'en', 'Asia/Kolkata')).toBe('Jan 5');
    expect(formatDay(MORNING, 'en', 'America/New_York')).toBe('Jan 4');
    expect(formatDay(MORNING, 'hi', 'Asia/Kolkata')).toBe('5 जन॰');
  });
});

describe('the clock', () => {
  it.each([
    ['en', 'Asia/Kolkata', { clock: '9:10', period: 'AM', hour: 9 }],
    ['en', 'America/New_York', { clock: '10:40', period: 'PM', hour: 22 }],
    ['en', 'Mars/Olympus', { clock: '3:40', period: 'AM', hour: 3 }],
    ['fr-CA', 'Asia/Kolkata', { clock: '9 h 10', period: 'a.m.', hour: 9 }],
  ])('says it in %s, in %s', (language, timeZone, wanted) => {
    const { clock, period, hour } = clockParts(MORNING, language, timeZone);
    expect({ clock: plain(clock), period: plain(period), hour }).toEqual(wanted);
  });
  it('begins the day at 0', () => {
    expect(clockParts(0, 'en', 'UTC')).toMatchObject({ clock: '12:00', hour: 0 });
  });
  it.each([
    [0, 'night'],
    [4, 'night'],
    [5, 'morning'],
    [11, 'morning'],
    [12, 'afternoon'],
    [15, 'afternoon'],
    [16, 'evening'],
    [19, 'evening'],
    [20, 'night'],
  ])('%d is %s', (hour, part) => {
    expect(dayPartOf(hour)).toBe(part);
  });
});
