// LiveScreen contract validation and Moment builder for KIT-7.
import type {
  CommandId,
  LiveScreen,
  Moment,
  MomentReason,
  Ref,
  ScreenQuery,
} from '../../../packages/protocol/src/index.ts';
import { COMMANDS, schemas } from '../../../packages/protocol/src/index.ts';
import type { LanternWorld, ScreenMeta } from './built.ts';
import { isRecord } from './screen-parts.ts';

const WHY_KINDS = new Set<MomentReason['kind']>([
  'opened',
  'asked',
  'changed',
  'event_soon',
  'arriving',
  'something_broke',
  'ready',
  'day_over',
]);
const PRIVACY = new Set(['public', 'private_no_train']);
const MADE_BY = new Set(['rules', 'model']);
const SIZES = new Set(['main', 'side']);
const LIVE_KEYS = new Set([
  'id',
  'catalog',
  'why',
  'title',
  'line',
  'queries',
  'parts',
  'chips',
  'madeFrom',
  'picks',
  'privacy',
  'madeBy',
  'madeAt',
  'kept',
  'route',
  'previousId',
  'lastChange',
]);
const REF_PATTERN = /^item:\/\/[^/]+\/[^/]+\/[^/]+$/;

const checkOneQuery = (name: string, q: unknown, faults: string[]): ScreenQuery | undefined => {
  if (!isRecord(q) || typeof q.command !== 'string' || !isRecord(q.args)) {
    faults.push(`query "${name}" has invalid shape`);
    return undefined;
  }
  const spec = COMMANDS[q.command as CommandId];
  if (!spec) {
    faults.push(`query "${name}" uses unknown command "${q.command}"`);
    return undefined;
  }
  if (spec.risk !== 'read') faults.push(`query "${name}" command "${q.command}" has risk "${spec.risk}", not "read"`);
  if (!schemas.server.commands[q.command as CommandId].input.safeParse(q.args).success) {
    faults.push(`query "${name}" args fail schema for "${q.command}"`);
  }
  return q as unknown as ScreenQuery;
};

const checkQueries = (rawQueries: unknown, faults: string[]): void => {
  if (!isRecord(rawQueries)) {
    faults.push('queries must be an object');
    return;
  }
  for (const [name, q] of Object.entries(rawQueries)) checkOneQuery(name, q, faults);
};

const checkParts = (rawParts: unknown, faults: string[]): void => {
  if (!Array.isArray(rawParts) || rawParts.length === 0 || rawParts.length > 7) {
    faults.push('parts must contain 1 to 7 entries');
    return;
  }
  const ids = new Set<string>();
  for (const entry of rawParts) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !SIZES.has(String(entry.size))) {
      faults.push('each part needs id and size ("main" | "side")');
      continue;
    }
    if (ids.has(entry.id)) faults.push(`duplicate part id "${entry.id}"`);
    ids.add(entry.id);
    if (!schemas.server.ScreenPart.safeParse(entry.body).success) {
      faults.push(`part "${entry.id}" fails ScreenPart schema`);
    }
  }
};

const checkSources = (raw: Record<string, unknown>, faults: string[]): void => {
  if (!Array.isArray(raw.madeFrom) || raw.madeFrom.length === 0) {
    faults.push('madeFrom must list at least one source');
    return;
  }
  for (const src of raw.madeFrom) {
    if (!isRecord(src) || typeof src.text !== 'string' || !REF_PATTERN.test(String(src.ref))) {
      faults.push('madeFrom entries require text and valid Ref');
    }
  }
};

const isStringList = (v: unknown, max: number): boolean =>
  Array.isArray(v) && v.length <= max && v.every((c) => typeof c === 'string');

const hasNonEmptyString = (v: unknown): boolean => typeof v === 'string' && v.length > 0;

const checkUnknownKeys = (raw: Record<string, unknown>, faults: string[]): void => {
  for (const key of Object.keys(raw)) {
    if (!LIVE_KEYS.has(key)) faults.push(`unknown LiveScreen field "${key}"`);
  }
};

const checkKeysAndPrimitives = (raw: Record<string, unknown>, faults: string[]): void => {
  checkUnknownKeys(raw, faults);
  const checks: [ok: boolean, msg: string][] = [
    [hasNonEmptyString(raw.id), 'id must be a non-empty string'],
    [raw.catalog === 'parts@1', `catalog must be "parts@1", got ${String(raw.catalog)}`],
    [WHY_KINDS.has(raw.why as MomentReason['kind']), `invalid why "${String(raw.why)}"`],
    [hasNonEmptyString(raw.title), 'title must be a non-empty string'],
    [isStringList(raw.chips, 3), 'chips must be at most 3 strings'],
    [PRIVACY.has(String(raw.privacy)), `invalid privacy "${String(raw.privacy)}"`],
    [MADE_BY.has(String(raw.madeBy)), `invalid madeBy "${String(raw.madeBy)}"`],
    [typeof raw.madeAt === 'number' && Number.isFinite(raw.madeAt), 'madeAt must be a finite timestamp'],
    [typeof raw.kept === 'boolean', 'kept must be boolean'],
    [raw.kept === hasNonEmptyString(raw.route), 'kept must match route'],
    [isRecord(raw.picks), 'picks must be an object'],
  ];
  for (const [ok, msg] of checks) if (!ok) faults.push(msg);
};

export const checkScreenContract = (raw: unknown): { screen: LiveScreen | null; faults: string[] } => {
  if (!isRecord(raw)) return { screen: null, faults: ['recorded screen must be a JSON object'] };
  const faults: string[] = [];
  checkKeysAndPrimitives(raw, faults);
  checkSources(raw, faults);
  checkQueries(raw.queries, faults);
  checkParts(raw.parts, faults);
  return { screen: faults.length === 0 ? (raw as unknown as LiveScreen) : null, faults };
};

const partOfDayFor = (at: number): Moment['partOfDay'] => {
  const hour = new Date(at + 330 * 60_000).getUTCHours();
  if (hour < 7) return 'early';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return hour < 21 ? 'evening' : 'night';
};

const reasonFor = (screen: LiveScreen, world: LanternWorld): MomentReason => {
  const ref = screen.madeFrom[0]?.ref ?? ('item://calendar/event/default' as Ref);
  const task = (world.tasks[0]?.id ?? 'task_1') as Moment['working'][number];
  const map: Record<MomentReason['kind'], MomentReason> = {
    opened: { kind: 'opened' },
    asked: { kind: 'asked', text: screen.title },
    changed: { kind: 'changed', screen: screen.previousId ?? screen.id, text: screen.lastChange?.text ?? '' },
    event_soon: { kind: 'event_soon', event: ref, minutes: 20 },
    arriving: { kind: 'arriving', event: ref, minutes: 12 },
    something_broke: { kind: 'something_broke', ref },
    ready: { kind: 'ready', task },
    day_over: { kind: 'day_over' },
  };
  return map[screen.why];
};

export const momentFor = (meta: ScreenMeta, world: LanternWorld, screen: LiveScreen): Moment => {
  const person = world.people.find((p) => p.name.startsWith(meta.as ?? 'Meera')) ?? world.people[0];
  const at = Date.parse(meta.at);
  return {
    userId: (person?.id ?? 'user_meera') as Moment['userId'],
    workspaceId: world.workspace.id,
    at,
    timeZone: world.workspace.timeZone,
    partOfDay: partOfDayFor(at),
    on: meta.on,
    width: meta.width,
    hands: meta.id === 'PhoneLiveCab' || meta.id === 'PhoneLiveWhy' ? 'busy' : 'free',
    why: reasonFor(screen, world),
    waiting: world.approvals.filter((a) => a.status === 'pending').map((a) => a.id),
    working: world.tasks.filter((t) => t.status === 'working').map((t) => t.id),
    habits: [],
  };
};
