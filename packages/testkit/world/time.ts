// Kolkata wall-clock helpers. The whole story happens in Asia/Kolkata, which has no daylight saving,
// so the offset is fixed at +05:30. Story strings without an offset are Kolkata local time.
import type { Millis } from '../../../protocol/src/index.ts';

export const KOLKATA_OFFSET_MIN = 330;
export const TUE_JAN_5 = Date.parse('2027-01-05T00:00:00+05:30');
export const FRI_JAN_8 = Date.parse('2027-01-08T00:00:00+05:30');

/** Parses the story's dates and times, treating a missing offset as Kolkata local time. */
export const parseStoryTime = (raw: string): Millis => {
  const text = raw.trim();
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text)) return Date.parse(text);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return Date.parse(`${text}T00:00:00+05:30`);
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(text)) {
    return Date.parse(`${text.replace(' ', 'T')}+05:30`);
  }
  return Date.parse(text);
};

/** Tuesday 2027-01-05 at an HH:MM wall time, used by the day's timeline and channel messages. */
export const tueAt = (hhmm: string): Millis => dayAt(TUE_JAN_5, hhmm);

/** Friday 2027-01-08 at an HH:MM wall time. */
export const friAt = (hhmm: string): Millis => dayAt(FRI_JAN_8, hhmm);

export const dayAt = (dayStart: Millis, hhmm: string): Millis => {
  const [h = '0', m = '0'] = hhmm.split(':');
  return dayStart + Number(h) * 3_600_000 + Number(m) * 60_000;
};

/** "7:58 AM" or "19:58" -> minutes after midnight. */
export const clockMinutes = (raw: string): number | null => {
  const match = /(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?/.exec(raw);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
};

/** Kolkata wall minutes after midnight for an instant. */
export const wallMinutes = (at: Millis): number => {
  const shifted = new Date(at + KOLKATA_OFFSET_MIN * 60_000);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
};

/** A full timestamp at the given Kolkata wall clock on the Tuesday. */
export const tueClock = (clock: string): Millis => {
  const mins = clockMinutes(clock);
  return mins === null ? TUE_JAN_5 : TUE_JAN_5 + mins * 60_000;
};
