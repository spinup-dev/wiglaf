import type { FoundItem, LibraryItem, MailLine, RecordQuery, RecordRow } from '../../../protocol/src/index.ts';
import { refOf } from '../items.ts';
import { isOfTable } from '../make/records.ts';
import type { LanternWorld } from '../types.ts';
import { type Answers, found, hasWords, pageOf } from './answers.ts';

const isMine = (letter: MailLine, { people, workspace }: LanternWorld): boolean =>
  people.some(({ name, email }) => email === letter.from && name.split(' ')[0] === workspace.as);
const isShown = (letter: MailLine, show: 'needs_answer' | 'all' | 'sent', world: LanternWorld): boolean => {
  if (show === 'sent') return isMine(letter, world);
  return show === 'needs_answer' ? letter.needsAnswer : !isMine(letter, world);
};

type Where = NonNullable<RecordQuery['where']>[number];
const TESTS: Readonly<Record<Where['is'], (held: unknown, value: unknown) => boolean>> = {
  equal: (held, value) => held === value,
  not: (held, value) => held !== value,
  more: (held, value) => Number(held) > Number(value),
  less: (held, value) => Number(held) < Number(value),
  contains: (held, value) => hasWords(String(held), String(value)),
  empty: (held) => held === null || held === undefined || held === '',
};
const holds =
  (query: RecordQuery) =>
  (row: RecordRow): boolean =>
    (query.where ?? []).every(({ field, is, value }) => TESTS[is](row.values[field], value));

const compare = (a: unknown, b: unknown): number =>
  typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'en');
const inOrder =
  (query: RecordQuery) =>
  (a: RecordRow, b: RecordRow): number => {
    for (const { field, down } of query.sort ?? []) {
      const order = compare(a.values[field], b.values[field]);
      if (order !== 0) return down ? -order : order;
    }
    return 0;
  };

/** A file's card and its row are made from the same entry of the story, so its title leads from one to the other. */
const libraryOf = ({ files, items }: LanternWorld): LibraryItem[] => {
  const byTitle = new Map(Object.values(items).map((card) => [card.title, card.ref]));
  return files.map(({ title, kind, madeBy, updatedAt }) => ({
    ref: found(byTitle.get(title), title),
    title,
    kind,
    madeBy,
    updatedAt,
  }));
};

const KIND_OF_BLOCK: Readonly<Record<string, FoundItem['kind']>> = {
  mail: 'message',
  records: 'row',
  tasks: 'task',
  docs: 'file',
  sheets: 'file',
  slides: 'file',
  apps: 'file',
  dashboards: 'file',
  whiteboards: 'file',
  designs: 'file',
  motion: 'file',
  library: 'file',
};
const searchable = ({ items }: LanternWorld): FoundItem[] =>
  Object.values(items).map(({ ref, title, lines }) => ({
    ref,
    title,
    line: lines.join(', '),
    kind: KIND_OF_BLOCK[ref.split('/')[2] ?? ''] ?? 'page',
  }));

const contactsOf = ({ items }: LanternWorld) =>
  Object.values(items)
    .filter(({ ref }) => ref.startsWith('item://contacts/person/'))
    .map(({ ref, title }) => ({ ref, name: title }));

export const thingAnswers: Answers = {
  'mail.threads': (world, { connectionId, show = 'all', words, ...ask }) =>
    pageOf(
      world.mail.filter(
        (letter) =>
          (connectionId === undefined || letter.connectionId === connectionId) &&
          isShown(letter, show, world) &&
          hasWords(`${letter.from} ${letter.subject} ${letter.line}`, words),
      ),
      ask,
    ),
  'calendar.events': ({ calendar }, { from, until, connectionId }) =>
    calendar.filter(
      (event) =>
        event.from < until &&
        event.until > from &&
        (connectionId === undefined || event.connectionId === connectionId),
    ),
  'contacts.find': (world, { words }) => contactsOf(world).filter(({ name }) => hasWords(name, words)),
  'contacts.phone': ({ phones }, { ref }) => {
    const number = phones[ref];
    return number === undefined ? null : { number };
  },
  'records.bases': ({ bases }, ask) =>
    pageOf(
      bases.map(({ id, name, template }) => ({ id, name, ...(template === undefined ? {} : { template }) })),
      ask,
    ),
  'records.base': ({ bases }, { baseId }) =>
    found(
      bases.find((base) => base.id === baseId),
      baseId,
    ),
  'records.find': ({ bases, records }, { baseId, table, query = {}, words, ...ask }) => {
    const base = bases.find((one) => one.id === baseId);
    found(
      base?.tables.find((one) => one.id === table),
      `table ${table} in ${baseId}`,
    );
    const rows = records
      .filter((row) => isOfTable(row, table))
      .filter(holds(query))
      .filter((row) => hasWords(Object.values(row.values).join(' '), words))
      .sort(inOrder(query));
    return { ...pageOf(rows, ask), total: rows.length };
  },
  'library.list': (world, { kind, words, from, ...ask }) => {
    const people = new Set(world.people.map(({ name }) => name.split(' ')[0]));
    return pageOf(
      libraryOf(world).filter(
        (item) =>
          (kind === undefined || item.kind === kind) &&
          (from === undefined || people.has(item.madeBy) === (from === 'me')) &&
          hasWords(item.title, words),
      ),
      ask,
    );
  },
  'search.find': (world, { words, limit = 20 }) => {
    const items = searchable(world).filter((item) => hasWords(`${item.title} ${item.line}`, words));
    const [best] = items;
    return { ...(best ? { best } : {}), items: items.slice(0, limit), commands: [] };
  },
  'rooms.list': ({ channels }) => channels,
  'rooms.get': ({ channels }, { channel }) =>
    found(
      channels.find((one) => one.id === channel),
      channel,
    ),
  'rooms.messages': ({ channels, messages }, { channel, ...ask }) => {
    const room = found(
      channels.find((one) => one.id === channel),
      channel,
    );
    return pageOf(refOf('rooms/channel', room.name) === refOf('rooms/channel', 'march-launch') ? messages : [], ask);
  },
};
