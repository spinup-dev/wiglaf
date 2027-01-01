// DAT-9: times are stored in UTC and shown in the person's zone.
// The same stored number is read by people in several zones. The hour and the day each one sees are worked out by hand from the rules of their zone.
import { afterEach, describe, expect, it } from 'vitest';
import type { Line, Millis } from '../../../contracts/protocol/ids.ts';
import { MORNING, type Reader } from './built.ts';
import { copyWith, once } from './copy.ts';

const WORDS = { on: '{{at, day}}', at: '{{at, hour}}' };
const copy = once(() => copyWith({ 'packages/blocks/badges': { en: WORDS, hi: WORDS } }));
/** What someone reads of a row, which holds a number of milliseconds and no zone. */
const shown = async (at: Millis, timeZone: string, language = 'en'): Promise<{ day: string; hour: string }> => {
  const { say } = await copy().words();
  const reader: Reader = { language, timeZone };
  const read = (entry: string) => say(JSON.parse(JSON.stringify({ say: entry, with: { at: { at } } })) as Line, reader);
  return { day: read('badges.on'), hour: read('badges.at') };
};
/** "3 AM" and "3:00 AM" are both right. Which space stands before AM is for Intl to say. */
const clock = (hour: number, minute: number, half: 'AM' | 'PM'): RegExp =>
  new RegExp(`^${hour}${minute ? `:${String(minute).padStart(2, '0')}` : '(:00)?'}\\s${half}$`);
const date = (month: string, day: number): RegExp => new RegExp(`${month}[a-z]* ${day}\\b`);

const NEW_YORK = 'America/New_York';
const KOLKATA = 'Asia/Kolkata';
type Case = [what: string, at: Millis, zone: string, sees: { day: RegExp; hour: RegExp }];
const CASES: Case[] = [
  // March 14, 2027: at 2 AM the clock jumps to 3 AM. Before it New York is 5 hours behind UTC, after it 4.
  [
    'New York, the last minute of winter',
    Date.UTC(2027, 2, 14, 6, 59),
    NEW_YORK,
    { day: date('Mar', 14), hour: clock(1, 59, 'AM') },
  ],
  [
    'New York, a minute later',
    Date.UTC(2027, 2, 14, 7, 0),
    NEW_YORK,
    { day: date('Mar', 14), hour: clock(3, 0, 'AM') },
  ],
  [
    'New York, noon the day before',
    Date.UTC(2027, 2, 13, 17, 0),
    NEW_YORK,
    { day: date('Mar', 13), hour: clock(12, 0, 'PM') },
  ],
  [
    'New York, noon the day after',
    Date.UTC(2027, 2, 15, 16, 0),
    NEW_YORK,
    { day: date('Mar', 15), hour: clock(12, 0, 'PM') },
  ],
  // November 7, 2027: at 2 AM it's 1 AM again, so half past one comes twice.
  [
    'New York, half past one',
    Date.UTC(2027, 10, 7, 5, 30),
    NEW_YORK,
    { day: date('Nov', 7), hour: clock(1, 30, 'AM') },
  ],
  [
    'New York, half past one again',
    Date.UTC(2027, 10, 7, 6, 30),
    NEW_YORK,
    { day: date('Nov', 7), hour: clock(1, 30, 'AM') },
  ],
  [
    'New York, an hour after that',
    Date.UTC(2027, 10, 7, 7, 30),
    NEW_YORK,
    { day: date('Nov', 7), hour: clock(2, 30, 'AM') },
  ],
  // Kolkata is 5 and a half hours ahead, all year.
  ['Kolkata, on most mockups', MORNING, KOLKATA, { day: date('Jan', 5), hour: clock(9, 10, 'AM') }],
  [
    'Kolkata, a minute before midnight',
    Date.UTC(2027, 0, 4, 18, 29),
    KOLKATA,
    { day: date('Jan', 4), hour: clock(11, 59, 'PM') },
  ],
  ['Kolkata, midnight', Date.UTC(2027, 0, 4, 18, 30), KOLKATA, { day: date('Jan', 5), hour: clock(12, 0, 'AM') }],
  [
    'Kolkata, while New York jumps',
    Date.UTC(2027, 2, 14, 7, 0),
    KOLKATA,
    { day: date('Mar', 14), hour: clock(12, 30, 'PM') },
  ],
  // Two more: a zone with three quarters of an hour, and one that is a day ahead of New York.
  ['Kathmandu', MORNING, 'Asia/Kathmandu', { day: date('Jan', 5), hour: clock(9, 25, 'AM') }],
  ['Auckland', Date.UTC(2027, 0, 5, 12, 0), 'Pacific/Auckland', { day: date('Jan', 6), hour: clock(1, 0, 'AM') }],
];

describe('DAT-9', () => {
  const machine = process.env.TZ;
  afterEach(() => {
    if (machine === undefined) delete process.env.TZ;
    else process.env.TZ = machine;
  });

  it.each(CASES)('%s', async (_, at, zone, { day, hour }) => {
    const seen = await shown(at, zone);
    expect(seen.hour).toMatch(hour);
    expect(seen.day).toMatch(day);
  });
  it('gives one moment its own day and hour in each zone', async () => {
    expect((await shown(MORNING, NEW_YORK)).day).toMatch(date('Jan', 4));
    expect((await shown(MORNING, NEW_YORK)).hour).toMatch(clock(10, 40, 'PM'));
    expect((await shown(MORNING, KOLKATA)).day).toMatch(date('Jan', 5));
  });
  it('does so in Hindi too', async () => {
    expect((await shown(Date.UTC(2027, 0, 4, 18, 30), KOLKATA, 'hi')).day).toMatch(/\b5\b/);
    expect((await shown(MORNING, KOLKATA, 'hi')).hour).toContain('9:10');
    expect((await shown(MORNING, NEW_YORK, 'hi')).hour).toContain('10:40');
  });
  it.each(['UTC', 'Pacific/Auckland', 'America/Los_Angeles'])(
    "goes by the person's zone when the machine stands in %s",
    async (zone) => {
      process.env.TZ = zone;
      const seen = await shown(MORNING, KOLKATA);
      expect(seen.day).toMatch(date('Jan', 5));
      expect(seen.hour).toMatch(clock(9, 10, 'AM'));
    },
  );
});
