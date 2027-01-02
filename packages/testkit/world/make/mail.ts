import type { CalendarEvent, MailLine, Millis, Ref } from '../../../protocol/src/index.ts';
import { dayOf, isOver, momentOf } from '../clock.ts';
import { connectionId, GMAIL } from '../ids.ts';
import { refOf } from '../items.ts';
import type { Story, StoryMail } from '../story.ts';

/** When each letter that waits got its answer, as theDay tells. Nobody has answered Kiran's first one: the second is the answer. */
const ANSWERED: Readonly<Record<string, string>> = {
  'Re: Badges for March 14': '11:50',
  'Final numbers': '12:40',
  'Let’s go ahead': '15:10',
};

/** Two letters may have the same subject, so their day is in the id. */
const mailId = (subject: string, at: Millis): string =>
  refOf('mail/message', `${subject} ${at}`).replace('item://mail/message/', '');

export const mailRef = (story: Story, subject: string): Ref => {
  const letter = [...story.mail, ...story.sent].find((known) => known.subject === subject);
  if (!letter) throw new Error(`The story has no letter called "${subject}"`);
  return refOf('mail/message', mailId(subject, momentOf(letter.at)));
};

const needsAnswer = (letter: StoryMail, at: Millis): boolean => {
  const answered = ANSWERED[letter.subject];
  return letter.needsAnswer === true && (answered === undefined || !isOver(at, answered));
};

const received = (story: Story, at: Millis): MailLine[] =>
  story.mail
    // An older letter of a thread stands under the newest one, as in every mailbox.
    .filter((letter) => letter.inThread === undefined)
    .map((letter) => ({
      id: mailId(letter.subject, momentOf(letter.at)),
      connectionId: GMAIL,
      from: letter.from,
      subject: letter.subject,
      line: letter.body,
      at: momentOf(letter.at),
      needsAnswer: needsAnswer(letter, at),
      unread: false,
    }));

/** A letter leaves with a yes, so it's in Sent from the minute after. */
const sent = (story: Story, at: Millis): MailLine[] =>
  story.sent.flatMap((letter) =>
    letter.subject === undefined || !isOver(at, letter.at)
      ? []
      : {
          id: mailId(letter.subject, momentOf(letter.at)),
          connectionId: GMAIL,
          from: story.approval.from,
          subject: letter.subject,
          line: letter.body ?? letter.what ?? '',
          at: momentOf(letter.at),
          needsAnswer: false,
          unread: false,
        },
  );

/** Meera's mailbox, what she sent included, newest first. */
export const makeMail = (story: Story, at: Millis): MailLine[] =>
  [...received(story, at).filter((line) => line.at <= at), ...sent(story, at)].sort((a, b) => b.at - a.at);

/** Who else is there, and where, for the events of which the story says it in another place. */
const MORE: Readonly<Record<string, { people?: readonly string[]; place?: string }>> = {
  'Call the caterer': { people: ['Rohan Mehta'] },
  'Venue visit': { place: 'Glasshouse' },
};

/** The week also shows what helpers do by themselves. Only what people do is in the calendar. */
export const makeCalendar = (story: Story): CalendarEvent[] => {
  const helpers = new Set(story.helpers.map(({ name }) => name));
  const week = Object.entries(story.week).flatMap(([column, rows]) =>
    rows
      .filter(([, , , who]) => !helpers.has(who))
      .map(([from, until, title, who]) => {
        const { people = who === 'Meera' ? [] : who.split(' and '), place } = MORE[title] ?? {};
        const day = dayOf(column);
        return makeEvent({
          title,
          people,
          from: `${day}T${from}`,
          until: `${day}T${until}`,
          ...(place ? { place } : {}),
        });
      }),
  );
  const { launch, workspace } = story;
  // The nudge to the photographer says until when: "from 6 to 10 PM".
  const evening = makeEvent({
    title: launch.title,
    people: story.channel.people.slice(1),
    from: `${launch.date}T${launch.time}`,
    until: `${launch.date}T22:00`,
    place: workspace.city,
  });
  return [...week, evening];
};

type EventFacts = { title: string; people: readonly string[]; from: string; until: string; place?: string };
const makeEvent = ({ title, people, from, until, place }: EventFacts): CalendarEvent => {
  const ref = refOf('calendar/event', title);
  return {
    id: ref.replace('item://calendar/event/', ''),
    connectionId: connectionId('Google Calendar'),
    ref,
    title,
    from: momentOf(from),
    until: momentOf(until),
    ...(place === undefined ? {} : { place }),
    people,
    mine: true,
  };
};
