import type { CardModel, Millis, Ref } from '../../../protocol/src/index.ts';
import { amountsIn } from '../check/values.ts';
import { hasCome, isOver } from '../clock.ts';
import { cardOf, refOf } from '../items.ts';
import type { Story } from '../story.ts';
import { MEERA, type Owned, own } from '../whose.ts';
import { refOfFile } from './files.ts';
import { memorySources, sourceRef } from './memory.ts';
import type { Whole } from './whole.ts';

const cards = <T>(rows: readonly Owned<T>[], cardOfOne: (it: T) => CardModel): Owned<CardModel>[] =>
  rows.map(({ whose, it }) => ({ whose, it: cardOfOne(it) }));

/** One card for each thing of the lists, for the same people. What it says is what its row says. */
const listed = (whole: Whole): Owned<CardModel>[] => [
  ...cards(whole.people, (person) => cardOf(refOf('people/member', person.name), person.name, person.email)),
  ...cards(whole.helpers, (helper) => cardOf(refOf('helpers/helper', helper.name), helper.name, helper.short)),
  ...cards(whole.tasks, ({ id, title, line }) =>
    cardOf(refOf('tasks/task', id), title, typeof line === 'string' ? line : undefined),
  ),
  ...cards(whole.approvals, (card) =>
    cardOf(refOf('approvals/approval', card.id), textOf(card.title), card.destination),
  ),
  ...cards(whole.mail, (letter) => cardOf(refOf('mail/message', letter.id), letter.subject, letter.from, letter.line)),
  ...cards(whole.calendar, (event) => cardOf(event.ref, event.title, event.place, event.people.join(', '))),
  ...cards(whole.days, (run) => cardOf(run.ref, run.title)),
  ...cards(whole.files, (file) => cardOf(refOfFile(file), file.title, file.madeBy)),
  ...cards(whole.channels, ({ name, purpose }) => cardOf(refOf('rooms/channel', name), name, purpose)),
  ...cards(whole.computers, ({ name, doing }) => cardOf(refOf('computers/computer', name), name, doing)),
  ...cards(whole.watches, (watch) => cardOf(refOf('schedule/watch', watch.title), watch.title, watch.words)),
  ...cards(whole.workflows, (flow) => cardOf(refOf('workflows/workflow', flow.title), flow.title, flow.trigger.kind)),
  ...cards(whole.connections, (account) =>
    cardOf(refOf('connections/connection', account.name), account.name, account.accountLabel),
  ),
  ...cards(whole.memory, (item) => cardOf(refOf('memory/item', item.id), item.content)),
  ...whole.bases.flatMap(({ whose, it: base }) =>
    own(
      whose,
      base.tables.map((table) => cardOf(refOf('records/table', table.name), table.name, base.name)),
    ),
  ),
  ...cards(whole.records, (row) => cardOf(row.ref, nameOfRow(row.values), lineOfRow(row.values))),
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

/** Everything that can be pointed at, each with whose it is. Who the vendors are comes from Meera's own contacts. */
export const makeCards = (story: Story, whole: Whole, at: Millis): Owned<CardModel>[] => [
  ...listed(whole),
  ...own(MEERA, [...outsiders(story), ...meerasOwn(story), ...meerasMoments(story, at)]),
  ...own(['Dev'], devsMoments(story, at)),
];

/** No phone in India begins with 0, so nobody can be called by mistake. */
const nobodysNumber = (n: number): string => `+91 00000 0000${n}`;
const CAN_BE_CALLED: readonly Ref[] = [
  refOf('contacts/person', 'Rohan Mehta'),
  refOf('contacts/person', 'Anu'),
  refOf('contacts/company', 'Sahyadri Tours'),
];
/** The numbers of those whose card this person has. */
export const makePhones = (items: Readonly<Record<Ref, CardModel>>): Record<Ref, string> =>
  Object.fromEntries(
    CAN_BE_CALLED.map((ref, i) => [ref, nobodysNumber(i + 1)] as const).filter(([ref]) => ref in items),
  );
