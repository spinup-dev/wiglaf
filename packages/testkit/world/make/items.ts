import type { CardModel, Millis, Ref } from '../../../protocol/src/index.ts';
import { amountsIn } from '../check/values.ts';
import { hasCome, isOver } from '../clock.ts';
import { cardOf, refOf } from '../items.ts';
import type { Story } from '../story.ts';
import type { LanternWorld } from '../types.ts';
import { refOfFile } from './files.ts';
import { memorySources, sourceRef } from './memory.ts';

type Lists = Omit<LanternWorld, 'items' | 'phones'>;

/** One card for each thing of the lists. What it says is what its row says. */
const listed = (world: Lists): CardModel[] => [
  ...world.people.map((person) => cardOf(refOf('people/member', person.name), person.name, person.email)),
  ...world.helpers.map((helper) => cardOf(refOf('helpers/helper', helper.name), helper.name, helper.short)),
  ...world.tasks.map((task) =>
    cardOf(refOf('tasks/task', task.id), task.title, typeof task.line === 'string' ? task.line : undefined),
  ),
  ...world.approvals.map((card) => cardOf(refOf('approvals/approval', card.id), textOf(card.title), card.destination)),
  ...world.mail.map((letter) => cardOf(refOf('mail/message', letter.id), letter.subject, letter.from, letter.line)),
  ...world.calendar.map((event) => cardOf(event.ref, event.title, event.place, event.people.join(', '))),
  ...world.days.map((run) => cardOf(run.ref, run.title)),
  ...world.files.map((file) => cardOf(refOfFile(file), file.title, file.madeBy)),
  ...world.channels.map((channel) => cardOf(refOf('rooms/channel', channel.name), channel.name, channel.purpose)),
  ...world.computers.map((computer) =>
    cardOf(refOf('computers/computer', computer.name), computer.name, computer.doing),
  ),
  ...world.watches.map((watch) => cardOf(refOf('schedule/watch', watch.title), watch.title, watch.words)),
  ...world.workflows.map((flow) => cardOf(refOf('workflows/workflow', flow.title), flow.title, flow.trigger.kind)),
  ...world.connections.map((account) =>
    cardOf(refOf('connections/connection', account.name), account.name, account.accountLabel),
  ),
  ...world.memory.map((item) => cardOf(refOf('memory/item', item.id), item.content)),
  ...world.bases.flatMap((base) =>
    base.tables.map((table) => cardOf(refOf('records/table', table.name), table.name, base.name)),
  ),
  ...world.records.map((row) => cardOf(row.ref, nameOfRow(row.values), lineOfRow(row.values))),
];
const textOf = (line: CardModel['title'] | { say: string }): string => (typeof line === 'string' ? line : line.say);
const nameOfRow = (values: Readonly<Record<string, unknown>>): string =>
  String(values.name ?? values.item ?? values.day ?? values.at);
const lineOfRow = ({ line, next, waitingFor, note }: Readonly<Record<string, unknown>>): string | undefined => {
  const text = line ?? next ?? waitingFor ?? note;
  return text ? String(text) : undefined;
};

/** Everyone outside whom the story names, with what they do for the launch. */
const outsiders = (story: Story): CardModel[] => [
  ...story.vendors.map(({ name, person }) => cardOf(refOf('contacts/company', name), name, person)),
  ...story.vendors.flatMap(({ name, person }) =>
    person ? cardOf(refOf('contacts/person', person), person, name) : [],
  ),
  cardOf(refOf('contacts/company', 'Sahyadri Tours'), 'Sahyadri Tours'),
];

/** What only one person's mailbox, calendar and memory hold. */
const meerasOwn = (story: Story): CardModel[] => [
  cardOf(refOf('mail/folder', 'Sent'), 'Sent'),
  ...memorySources(story).map((from) => cardOf(sourceRef(from), from)),
];

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** "Rohan has the menu: buffet for 80, ₹96,000" is a title and its line. */
const inTwo = (text: string): readonly [title: string, line: string] => {
  const [title = text, line = ''] = text.split(': ');
  return [title, capital(line)];
};

/** What one of the nine live screens points at and no list above holds. Each is there from the minute of its screen. */
const meerasMoments = (story: Story, at: Millis): CardModel[] => {
  const { ask, night, cab } = story.live;
  const [, tomorrow, more] = night.tomorrow;
  return [
    ...(hasCome(at, '11:40') ? callPlan(story) : []),
    ...(hasCome(at, '14:15')
      ? [
          cardOf(refOf('mail/folder', 'Nobody answered'), '11 emails', '3 threads with no answer'),
          ...ask.nudges.map(([who, text]) => cardOf(refOf('mail/draft', `nudge ${who}`), who, text)),
        ]
      : []),
    ...(hasCome(at, night.at)
      ? [
          ...night.done.map((done, i) => cardOf(refOf('today/done', `${i + 1}`), ...inTwo(done))),
          cardOf(refOf('today/next', tomorrow), tomorrow, more),
        ]
      : []),
    ...(hasCome(at, 'Fri 09:10')
      ? cab.look.map(([title, line]) => cardOf(refOf('docs/question', title), title, line))
      : []),
  ];
};
/** What the menu costs, as the story itself writes it when Meera's day is over. */
const menuPrice = ({ live, menu }: Story): string => {
  const price = live.night.done.flatMap(amountsIn).find(({ value }) => value === menu.total);
  if (!price) throw new Error(`The story never writes out what the menu costs: ${menu.total}`);
  return price.text;
};
const callPlan = (story: Story): CardModel[] => [
  cardOf(refOf('today/after-call', 'menu'), 'The menu goes to Rohan', 'You read the email first'),
  cardOf(
    refOf('today/after-call', 'price'),
    'The price goes into the budget',
    `${menuPrice(story)} for ${story.menu.people} people`,
  ),
  cardOf(refOf('today/after-call', 'channel'), 'march-launch hears what you decided', 'One line, when you say so'),
  cardOf(refOf('contacts/agreement', 'Rohan’s Kitchen'), 'Last year’s agreement', 'Set up by 4 PM on the day'),
  cardOf(
    refOf('today/fact', 'catering'),
    `${menuPrice(story)} in the budget`,
    `For ${story.menu.people} people, ${story.menu.picked}`,
  ),
];

const devsMoments = (story: Story, at: Millis): CardModel[] => [
  ...(hasCome(at, '11:40')
    ? [
        cardOf(refOf('code/version', 'sign-up before'), 'Before', 'Live now'),
        cardOf(refOf('code/version', 'sign-up after'), 'After', 'signup.ts, 6 lines'),
        cardOf(refOf('code/change', 'sign-up'), 'Fix the sign-up form', '42 checks pass. Undo takes a minute.'),
        ...story.live.dev.also.map(([title, line]) => cardOf(refOf('code/review', title), title, line)),
        cardOf(refOf('rooms/vote', 'Glasshouse'), 'You voted for the Glasshouse', 'It’s held until Friday'),
      ]
    : []),
  ...(hasCome(at, story.live.alarm.at) && !isOver(at, '21:40')
    ? [cardOf(refOf('apps/error', 'sign-up'), story.live.alarm.said, `${story.signUpsLastHour.sawAnError} people`)]
    : []),
];

export const makeCards = (story: Story, world: Lists): CardModel[] => {
  const { at, as } = world.workspace;
  return [
    ...listed(world),
    ...outsiders(story),
    ...(as === 'Meera' ? [...meerasOwn(story), ...meerasMoments(story, at)] : []),
    ...(as === 'Dev' ? devsMoments(story, at) : []),
  ];
};

/** No phone in India begins with 0, so nobody can be called by mistake. */
const nobodysNumber = (n: number): string => `+91 00000 0000${n}`;
const CAN_BE_CALLED: readonly Ref[] = [
  refOf('contacts/person', 'Rohan Mehta'),
  refOf('contacts/person', 'Anu'),
  refOf('contacts/company', 'Sahyadri Tours'),
];
export const makePhones = (): Record<Ref, string> =>
  Object.fromEntries(CAN_BE_CALLED.map((ref, i) => [ref, nobodysNumber(i + 1)]));
