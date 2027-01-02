import type { Brief, Millis, Ref } from '../../../protocol/src/index.ts';
import { dateOf, hasCome, isOver, momentOf, TODAY } from '../clock.ts';
import { refOf } from '../items.ts';
import type { Story } from '../story.ts';
import { mailRef } from './mail.ts';

/** Where each of the five things comes from, and when it was done. The venue, the late invoice and the price stay open all day. */
const sources = (story: Story): readonly { from: Ref; done?: string }[] => [
  { from: mailRef(story, 'Badges'), done: '11:50' },
  { from: refOf('calendar/event', 'Call the caterer'), done: '12:00' },
  { from: mailRef(story, 'Your hold') },
  { from: refOf('records/row', 'invoices Sahyadri Tours') },
  { from: mailRef(story, 'Sound and lights for March 14') },
];

/** Tuesday's brief. The story has no other, so on any other day there is none. */
export const makeBrief = (story: Story, at: Millis): Brief | null => {
  const { brief } = story;
  if (!hasCome(at, brief.at) || dateOf(at) !== TODAY) return null;
  const from = sources(story);
  return {
    day: TODAY,
    title: brief.title,
    line: brief.line,
    items: brief.items.map(([text, detail], i) => {
      const source = from[i];
      if (!source) throw new Error(`The story's brief has more than ${from.length} things`);
      const done = source.done !== undefined && isOver(at, source.done);
      return { id: `brief_${i + 1}`, text, detail, from: source.from, done };
    }),
    madeAt: momentOf(brief.at),
  };
};
