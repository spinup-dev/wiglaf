// JSON Pointer resolution and ScreenPart data-binding checks for KIT-7.
import type {
  FromData,
  LiveScreen,
  Ref,
  RowAction,
  ScreenAction,
  ScreenPart,
} from '../../../packages/protocol/src/index.ts';
import type { LanternWorld } from './built.ts';

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isFromData = (v: unknown): v is FromData =>
  isRecord(v) && typeof v.query === 'string' && typeof v.path === 'string';

const stepPointer = (cur: unknown, rawKey: string): unknown => {
  const key = rawKey.replaceAll('~1', '/').replaceAll('~0', '~');
  if (Array.isArray(cur)) {
    const idx = Number(key);
    return Number.isInteger(idx) && idx >= 0 && idx < cur.length ? cur[idx] : undefined;
  }
  return isRecord(cur) && key in cur ? cur[key] : undefined;
};

export const resolvePointer = (root: unknown, pointer: string): unknown => {
  const parts = (pointer.startsWith('/') ? pointer.slice(1) : pointer).split('/').filter(Boolean);
  let cur: unknown = root;
  for (const key of parts) cur = stepPointer(cur, key);
  return cur;
};

export type PartFindings = {
  refs: Ref[];
  calls: Ref[];
  commands: string[];
  fromData: FromData[];
  approvals: string[];
};

const addAction = (action: ScreenAction | undefined, out: PartFindings): void => {
  if (!action) return;
  if (action.kind === 'open') out.refs.push(action.ref);
  if (action.kind === 'call') {
    out.refs.push(action.ref);
    out.calls.push(action.ref);
  }
  if (action.kind === 'command') out.commands.push(action.command);
};

const collectChoiceOption = (
  opt: Extract<ScreenPart, { part: 'choices' }>['items'][number]['options'][number],
  out: PartFindings,
): void => {
  if (isFromData(opt.detail)) out.fromData.push(opt.detail);
  if (opt.picture) out.refs.push(opt.picture);
};

const collectChoices = (part: Extract<ScreenPart, { part: 'choices' }>, out: PartFindings): void => {
  for (const item of part.items) {
    if (isFromData(item.hint)) out.fromData.push(item.hint);
    for (const opt of item.options) collectChoiceOption(opt, out);
  }
};

type Collector<K extends ScreenPart['part']> = (part: Extract<ScreenPart, { part: K }>, out: PartFindings) => void;

const COLLECTORS: { [K in ScreenPart['part']]: Collector<K> } = {
  choices: collectChoices,
  who: (p, out) => {
    out.refs.push(p.ref, ...(p.facts ?? []));
    if (p.lastWord) out.fromData.push(p.lastWord);
    addAction(p.button?.action, out);
  },
  table: (p, out) => {
    out.fromData.push(p.rows);
    if (p.rowButton?.action.kind === 'command') out.commands.push(p.rowButton.action.command);
  },
  chart: (p, out) => out.fromData.push(p.rows),
  number: (p, out) => {
    out.fromData.push(p.value);
    if (p.compare) out.fromData.push(p.compare);
  },
  check_list: (p, out) => out.refs.push(...p.items.map((item) => item.from)),
  list: (p, out) => {
    for (const item of p.items) {
      out.refs.push(item.ref);
      addAction(item.button?.action, out);
    }
  },
  done_list: (p, out) => out.refs.push(...p.refs),
  before_after: (p, out) => {
    out.refs.push(p.before, p.after);
    if (p.change) out.refs.push(p.change);
  },
  way: (p, out) => {
    out.refs.push(p.to);
    for (const btn of p.buttons) addAction(btn.action, out);
  },
  next: (p, out) => out.refs.push(p.ref),
  file: (p, out) => out.refs.push(p.ref),
  item: (p, out) => {
    out.refs.push(p.ref);
    addAction(p.button?.action, out);
  },
  note: (p, out) => {
    if (p.from) out.refs.push(p.from);
    addAction(p.button?.action, out);
  },
  yes: (p, out) => out.approvals.push(p.approvalId),
  working: () => {},
};

export const collectScreenFindings = (screen: LiveScreen): PartFindings => {
  const out: PartFindings = {
    refs: screen.madeFrom.map((m) => m.ref),
    calls: [],
    commands: [],
    fromData: [],
    approvals: [],
  };
  for (const part of screen.parts) {
    const fn = COLLECTORS[part.body.part] as (p: ScreenPart, target: PartFindings) => void;
    fn(part.body, out);
  }
  return out;
};

const checkFromRowValues = (values: readonly unknown[], row: unknown, label: string, faults: string[]): void => {
  for (const val of values) {
    if (isRecord(val) && typeof val.fromRow === 'string' && resolvePointer(row, val.fromRow) === undefined) {
      faults.push(`${label} fromRow "${val.fromRow}" missing on row`);
    }
  }
};

const checkRowAction = (action: RowAction, row: unknown, world: LanternWorld, faults: string[]): void => {
  if (action.kind === 'say') {
    checkFromRowValues(action.text, row, 'rowButton', faults);
    return;
  }
  if (action.kind === 'command') {
    checkFromRowValues(Object.values(action.args), row, 'rowButton command arg', faults);
    return;
  }
  const resolved = resolvePointer(row, action.ref.fromRow);
  if (typeof resolved !== 'string' || !(resolved in world.items)) {
    faults.push(`rowButton ${action.kind} ref "${String(resolved)}" not in workspace`);
  } else if (action.kind === 'call' && !world.phones[resolved as Ref]) {
    faults.push(`rowButton call ref "${resolved}" has no phone number`);
  }
};

const checkTablePart = (
  id: string,
  body: Extract<ScreenPart, { part: 'table' }>,
  outputs: Readonly<Record<string, unknown>>,
  world: LanternWorld,
): string[] => {
  const rows = resolvePointer(outputs[body.rows.query], body.rows.path);
  if (!Array.isArray(rows) || rows.length === 0) return [`table "${id}" rows did not resolve to a non-empty array`];
  const faults: string[] = [];
  for (const row of rows) {
    for (const col of body.columns) {
      if (resolvePointer(row, col.path) === undefined) faults.push(`table "${id}" column "${col.path}" missing`);
    }
    if (body.rowButton) checkRowAction(body.rowButton.action, row, world, faults);
  }
  return faults;
};

const checkChartPart = (
  id: string,
  body: Extract<ScreenPart, { part: 'chart' }>,
  outputs: Readonly<Record<string, unknown>>,
): string[] => {
  const rows = resolvePointer(outputs[body.rows.query], body.rows.path);
  if (!Array.isArray(rows) || rows.length === 0) return [`chart "${id}" rows did not resolve to a non-empty array`];
  const faults: string[] = [];
  for (const row of rows) {
    if (resolvePointer(row, body.x) === undefined) faults.push(`chart "${id}" x "${body.x}" missing`);
    if (resolvePointer(row, body.y) === undefined) faults.push(`chart "${id}" y "${body.y}" missing`);
  }
  return faults;
};

export const checkCollectionParts = (
  screen: LiveScreen,
  outputs: Readonly<Record<string, unknown>>,
  world: LanternWorld,
): string[] =>
  screen.parts.flatMap(({ id, body }) => {
    if (body.part === 'table') return checkTablePart(id, body, outputs, world);
    if (body.part === 'chart') return checkChartPart(id, body, outputs);
    return [];
  });
