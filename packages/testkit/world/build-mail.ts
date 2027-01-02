// The inbox and the calendar. Mail is filtered by the clock: a message after `at` is not in the workspace yet.
import type { CalendarEvent, MailLine, Millis } from '../../../protocol/src/index.ts';
import { arr, obj, section, str } from './story.ts';
import { dayAt, parseStoryTime } from './time.ts';
import type { Registry } from './registry.ts';

export const buildMail = (at: Millis, reg: Registry): MailLine[] =>
  arr(section('mail'))
    .map((row, i) => {
      const m = obj(row);
      const id = `mail_${String(i + 1).padStart(2, '0')}`;
      const mailAt = parseStoryTime(str(m.at));
      const line: MailLine = {
        id,
        connectionId: 'conn_gmail' as MailLine['connectionId'],
        from: str(m.from),
        subject: str(m.subject),
        line: str(m.body),
        at: mailAt,
        needsAnswer: m.needsAnswer === true,
        unread: m.needsAnswer === true,
      };
      reg.ref('mail', 'message', id, line);
      return line;
    })
    .filter((m) => m.at <= at);

const WEEK_DAY: Record<string, string> = {
  'Mon 4': '2027-01-04',
  'Tue 5': '2027-01-05',
  'Wed 6': '2027-01-06',
  'Thu 7': '2027-01-07',
  'Fri 8': '2027-01-08',
};

export const buildCalendar = (reg: Registry): CalendarEvent[] => {
  const week = obj(section('week'));
  const events: CalendarEvent[] = [];
  for (const [dayKey, rows] of Object.entries(week)) {
    const date = WEEK_DAY[dayKey];
    if (!date || !Array.isArray(rows)) continue;
    const dayStart = parseStoryTime(date);
    for (const row of rows) {
      const [start = '09:00', end = '10:00', title = 'Event', who = ''] = row as string[];
      const id = `event_${date}_${start.replace(':', '')}_${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`;
      const event: CalendarEvent = {
        id,
        connectionId: 'conn_calendar' as CalendarEvent['connectionId'],
        ref: reg.ref('calendar', 'event', id),
        title,
        from: dayAt(dayStart, start),
        until: dayAt(dayStart, end),
        people: who ? who.split(/ and |, /).map((p) => p.trim()) : [],
        mine: true,
      };
      reg.ref('calendar', 'event', id, event);
      events.push(event);
    }
  }
  const launch = obj(section('launch'));
  const launchAt = parseStoryTime(`${str(launch.date, '2027-03-14')}T${str(launch.time, '18:00')}:00+05:30`);
  const launchId = 'event_launch';
  events.push({
    id: launchId,
    connectionId: 'conn_calendar' as CalendarEvent['connectionId'],
    ref: reg.ref('calendar', 'event', launchId),
    title: str(launch.title, 'Spring launch in Pune'),
    from: launchAt,
    until: launchAt + 4 * 3_600_000,
    place: 'Glasshouse Events',
    people: ['Meera', 'Dev', 'Lina'],
    mine: true,
  });
  return events;
};
