import type { Base, Field, FieldType, Millis, RecordRow } from '../../../protocol/src/index.ts';
import { DAY, dateOf, hasCome, isOver, MINUTE, momentOf } from '../clock.ts';
import { CUSTOMERS, LAUNCH_BASE } from '../ids.ts';
import { refOf } from '../items.ts';
import type { Story } from '../story.ts';

type Values = Readonly<Record<string, string | number | null>>;
/** One table: its fields, its rows by name, and since when it can be asked. */
type Table = {
  base: Base['id'];
  id: string;
  name: string;
  fields: readonly (readonly [id: string, type: FieldType, access?: Field['agentAccess']])[];
  rows: (story: Story, at: Millis) => readonly (readonly [name: string, values: Values])[];
  since?: string;
};

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'Asia/Kolkata' });
const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'Asia/Kolkata' });

/** "23 days late, due 2026-12-13" */
const invoice = (when: string, at: Millis): Values => {
  const due = when.match(/\d{4}-\d\d-\d\d/)?.[0];
  if (!due) throw new Error(`The story has an invoice without a day: "${when}"`);
  const daysLate = Math.round((momentOf(dateOf(at)) - momentOf(due)) / DAY);
  const day = (daysLate > -7 ? WEEKDAY : MONTH).format(momentOf(due));
  return { due, daysLate: Math.max(0, daysLate), line: daysLate > 0 ? `${daysLate} days late` : `Due ${day}` };
};

const customers: Table['rows'] = (story, at) =>
  story.customers.map(([name, stage, who, next, worth]) => {
    const changed = story.customerDetail.proposal[name];
    return [name, { name, stage: changed && isOver(at, '10:20') ? changed[1] : stage, who, next, worth }];
  });

const invoices: Table['rows'] = (story, at) =>
  story.invoices.rows.map(([name, amount, when]) => [name, { name, amount, ...invoice(when, at) }]);

const invoiceTotals: Table['rows'] = (story, at) => {
  const late = story.invoices.rows.filter(([, , when]) => Number(invoice(when, at).daysLate) > 0);
  return [
    ['Unpaid', { name: 'Unpaid', amount: story.invoices.total }],
    ['Late', { name: 'Late', amount: late.reduce((sum, [, amount]) => sum + amount, 0) }],
  ];
};

const byDay: Table['rows'] = ({ signUpDays, signUpsADay }) =>
  signUpDays.days.map((day, i) => {
    const signUps = signUpsADay[i] ?? 0;
    const broken = signUpDays.broken[i] ?? 0;
    return [day, { day, signUps, broken, good: signUps - broken }];
  });

const lastHour: Table['rows'] = ({ signUpsLastHour: { from, fiveMinutes } }) =>
  fiveMinutes.map((signUps, i) => {
    const at = momentOf(from) + i * 5 * MINUTE;
    return [`${i + 1}`, { at, signUps }];
  });

const moneySplit: Table['rows'] = ({ budget: { at1415 } }) => [
  ['Settled', { name: 'Settled', amount: at1415.settled }],
  ['Waiting', { name: 'Waiting', amount: at1415.waiting }],
  ['Free', { name: 'Free', amount: at1415.free }],
];

const TABLES: readonly Table[] = [
  {
    base: CUSTOMERS,
    id: 'customers',
    name: 'Customers',
    // "Your helpers can’t see what a deal is worth."
    fields: [
      ['name', 'text'],
      ['stage', 'choice'],
      ['who', 'person'],
      ['next', 'text'],
      ['worth', 'money', 'hidden'],
    ],
    rows: customers,
  },
  {
    base: CUSTOMERS,
    id: 'invoices',
    name: 'Invoices',
    fields: [
      ['name', 'text'],
      ['amount', 'money'],
      ['due', 'date'],
      ['daysLate', 'number'],
      ['line', 'text'],
    ],
    rows: invoices,
  },
  {
    base: CUSTOMERS,
    id: 'invoice_totals',
    name: 'Not paid yet',
    fields: [
      ['name', 'text'],
      ['amount', 'money'],
    ],
    rows: invoiceTotals,
  },
  {
    base: LAUNCH_BASE,
    id: 'budget',
    name: 'March launch budget',
    fields: [
      ['item', 'text'],
      ['who', 'text'],
      ['cost', 'money'],
      ['note', 'text'],
    ],
    rows: ({ budget }) => budget.rows.map(([item, who, cost, note]) => [item, { item, who, cost, note }]),
  },
  {
    base: LAUNCH_BASE,
    id: 'budget_split',
    name: 'If they don’t answer by Friday',
    fields: [
      ['name', 'text'],
      ['amount', 'money'],
    ],
    rows: moneySplit,
    since: '14:15',
  },
  {
    base: LAUNCH_BASE,
    id: 'unanswered',
    name: 'Vendors who haven’t answered',
    fields: [
      ['name', 'text'],
      ['waitingFor', 'text'],
      ['since', 'text'],
      ['worth', 'money'],
    ],
    rows: ({ budget }) =>
      budget.at1415.waitingOn.map(([name, waitingFor, since, worth]) => [name, { name, waitingFor, since, worth }]),
    since: '14:15',
  },
  {
    base: LAUNCH_BASE,
    id: 'sign_ups_by_day',
    name: 'Sign-ups a day',
    fields: [
      ['day', 'text'],
      ['signUps', 'number'],
      ['good', 'number'],
      ['broken', 'number'],
    ],
    rows: byDay,
  },
  {
    base: LAUNCH_BASE,
    id: 'sign_ups_last_hour',
    name: 'Sign-ups, last hour',
    fields: [
      ['at', 'date'],
      ['signUps', 'number'],
    ],
    rows: lastHour,
    since: '17:52',
  },
];

const PREFIX = 'record_';
/** A row's id begins with its table, because a RecordRow doesn't name it. */
export const isOfTable = (row: RecordRow, table: string): boolean => row.id.startsWith(`${PREFIX}${table}:`);

const isThere = (at: Millis) => (table: Table) => table.since === undefined || hasCome(at, table.since);

export const makeRecords = (story: Story, at: Millis): RecordRow[] =>
  TABLES.filter(isThere(at)).flatMap((table) =>
    table.rows(story, at).map(([name, values], i) => ({
      id: `${PREFIX}${table.id}:${i + 1}` as RecordRow['id'],
      ref: refOf('records/row', `${table.id} ${name}`),
      values,
      revision: 1,
      updatedAt: momentOf(table.since ?? '2027-01-04'),
    })),
  );

const NAMES: readonly (Pick<Base, 'id' | 'name'> & { template?: string })[] = [
  { id: CUSTOMERS, name: 'Customers', template: 'sales' },
  { id: LAUNCH_BASE, name: 'March launch' },
];
export const makeBases = (at: Millis): Base[] =>
  NAMES.map((base) => ({
    ...base,
    tables: TABLES.filter((table) => table.base === base.id)
      .filter(isThere(at))
      .map(({ id, name, fields }) => ({
        id,
        name,
        fields: fields.map(([field, type, agentAccess = 'read']) => ({ id: field, name: field, type, agentAccess })),
        views: [{ id: `${id}_table`, name: 'Table', kind: 'table' as const, query: {} }],
      })),
  }));
