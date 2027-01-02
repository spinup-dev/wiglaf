// The small record tables the live screens query. Every row is a protocol RecordRow whose values carry
// a __table tag, so records.find can serve the right table from one workspace list.
import type { Base, RecordRow } from '../../../protocol/src/index.ts';
import type { Registry } from './registry.ts';
import { tueAt } from './time.ts';

type Values = Record<string, unknown>;

let seq = 0;
const makeRow = (reg: Registry, table: string, id: string, values: Values): RecordRow => {
  const row: RecordRow = {
    id: `rec_${table}_${id}` as RecordRow['id'],
    ref: reg.ref('records', 'row', `${table}-${id}`),
    values: { __table: table, ...values },
    revision: 1,
    updatedAt: tueAt('10:20') + seq++,
  };
  return row;
};

const vendorRows = (reg: Registry): RecordRow[] =>
  [
    { id: 'lighthouse', vendor: 'LightHouse Audio', waiting: 'A price for sound and lights', since: '6 days', worth: 98000 },
    { id: 'pixel-pine', vendor: 'Pixel & Pine', waiting: 'Photos, March 14 free?', since: '3 hours', worth: 35000 },
    { id: 'bloom-co', vendor: 'Bloom & Co', waiting: 'Delivery on March 14', since: 'Yesterday', worth: 17000 },
  ].map((v) => makeRow(reg, 'unanswered-vendors', v.id, v));

const invoiceRows = (reg: Registry): RecordRow[] =>
  [
    { id: 'sahyadri', vendor: 'Sahyadri Tours', status: '23 days late', due: '2026-12-13', amount: 120000 },
    { id: 'banyan', vendor: 'Banyan Books', status: 'Due Friday', due: '2027-01-08', amount: 70000 },
    { id: 'marigold', vendor: 'Marigold Studio', status: 'Due January 20', due: '2027-01-20', amount: 50000 },
  ].map((v) => makeRow(reg, 'invoices', v.id, v));

const signupRows = (reg: Registry): RecordRow[] => {
  const days = ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'];
  const counts = [4, 5, 5, 8, 7, 10, 12];
  const broken = [0, 0, 0, 1, 1, 2, 3];
  return days.map((day, i) => makeRow(reg, 'signups', day.toLowerCase(), { day, count: counts[i], broken: broken[i] }));
};

const lastHourRows = (reg: Registry): RecordRow[] => {
  const counts = [2, 2, 1, 2, 2, 3, 2, 2, 3, 2, 0, 0];
  return counts.map((count, i) => {
    const total = 16 * 60 + 52 + i * 5;
    const h24 = Math.floor(total / 60);
    const h12 = ((h24 + 11) % 12) + 1;
    const label = `${h12}:${String(total % 60).padStart(2, '0')}`;
    return makeRow(reg, 'signup-last-hour', String(i), { t: label, count });
  });
};

const summaryRows = (reg: Registry): RecordRow[] => [
  makeRow(reg, 'invoice-summary', 'totals', { total: 240000, late: 120000, count: 3 }),
  makeRow(reg, 'budget-summary', 'at1415', { settled: 297800, waiting: 150000, free: 52200 }),
];

export const buildRecords = (reg: Registry): { bases: Base[]; records: RecordRow[] } => {
  const records = [
    ...vendorRows(reg),
    ...invoiceRows(reg),
    ...signupRows(reg),
    ...lastHourRows(reg),
    ...summaryRows(reg),
  ];
  const table = (id: string, name: string, fields: string[]): Base['tables'][number] => ({
    id,
    name,
    fields: fields.map((f) => ({ id: f, name: f, type: 'text' as const, agentAccess: 'read' as const })),
    views: [{ id: `view_${id}`, name: 'Table', kind: 'table' as const, query: {} }],
  });
  const base: Base = {
    id: 'base_lantern' as Base['id'],
    name: 'Lantern launch',
    template: 'sales',
    tables: [
      table('unanswered-vendors', 'Unanswered vendors', ['vendor', 'waiting', 'since', 'worth']),
      table('invoices', 'Invoices', ['vendor', 'status', 'due', 'amount']),
      table('signups', 'Sign-ups a day', ['day', 'count', 'broken']),
      table('signup-last-hour', 'Sign-ups last hour', ['t', 'count']),
    ],
  };
  reg.ref('records', 'base', base.id, base);
  return { bases: [base], records };
};
