// The story's times are times on a wall in Kolkata, which has no summer time.
import type { Millis } from '../../protocol/src/index.ts';

const OFFSET = '+05:30';
const OFFSET_MS = 330 * 60_000;
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** The day most of the story happens on. */
export const TODAY = '2027-01-05';
const WEEKDAYS: Readonly<Record<string, string>> = {
  Mon: '2027-01-04',
  Tue: TODAY,
  Wed: '2027-01-06',
  Thu: '2027-01-07',
  Fri: '2027-01-08',
};

/** '09:31' is today, 'Fri 09:10' that day of the same week, '2027-01-04' the start of a day. */
export const momentOf = (text: string): Millis => {
  const [, day, hour, minute] = /^(?:(\d{4}-\d\d-\d\d|[A-Z][a-z]{2})(?:[T ]|$))?(?:(\d\d):(\d\d))?/.exec(text) ?? [];
  const date = day === undefined ? TODAY : (WEEKDAYS[day] ?? day);
  const at = Date.parse(`${date}T${hour ?? '00'}:${minute ?? '00'}:00${OFFSET}`);
  if (!text || Number.isNaN(at)) throw new Error(`The story has a time nobody can read: "${text}"`);
  return at;
};

/** The day of 'Mon 4', as a date. */
export const dayOf = (column: string): string => {
  const day = WEEKDAYS[column.slice(0, 3)];
  if (!day) throw new Error(`The story has a day nobody can read: "${column}"`);
  return day;
};

/** The story tells time in minutes. What ends in a minute, such as a card that gets its yes, is still there during it. */
export const isOver = (at: Millis, time: string): boolean => at >= momentOf(time) + MINUTE;
export const hasCome = (at: Millis, time: string): boolean => at >= momentOf(time);

/** '2027-01-05' */
export const dateOf = (at: Millis): string => new Date(at + OFFSET_MS).toISOString().slice(0, 10);
/** 0 is Sunday. */
export const weekdayOf = (at: Millis): number => new Date(at + OFFSET_MS).getUTCDay();

/** '2m 10s' */
export const secondsOf = (text: string): number => {
  const [, minutes, seconds] = /^(?:(\d+)m)? ?(?:(\d+)s)?$/.exec(text) ?? [];
  if (minutes === undefined && seconds === undefined)
    throw new Error(`The story has a span nobody can read: "${text}"`);
  return Number(minutes ?? 0) * 60 + Number(seconds ?? 0);
};

/** '1 h 10 m', '12 min', '60 h' */
export const spanOf = (text: string): Millis => {
  const [, hours, minutes] = /^(?:(\d+) h)? ?(?:(\d+) m(?:in)?)?$/.exec(text) ?? [];
  if (hours === undefined && minutes === undefined) throw new Error(`The story has a span nobody can read: "${text}"`);
  return Number(hours ?? 0) * HOUR + Number(minutes ?? 0) * MINUTE;
};
