// KIT-7: The recorded answers are real ones.
//
// Each file named under `recorded` in design/screens.json (9 live screens):
//   tests/fixtures/screens/{LiveCall,LiveDev,LiveAsk,LiveWhy,PhoneLiveCab,PhoneLiveWhy,PhoneLiveAlarm,PhoneLiveAsk,PhoneLiveNight}.json
//
// Must:
// 1. Pass the LiveScreen & ScreenPart contract rules in contracts/protocol/screen.ts (strict fields, catalog 'parts@1',
//    1..7 parts, <=3 chips, kept === Boolean(route), read-only COMMANDS in queries with schema-valid args, valid Refs).
// 2. Draw with data from makeLanternWorld({ at, as }) alone:
//    - Every query runs through queryWorld(world, query) deterministically and matches schemas.server.commands[cmd].output.
//    - Every FromData pointer resolves to a defined, non-null value; every table/chart resolves non-empty rows and columns.
//    - Every Ref exists in world.items; every 'call' action has a phone number in world.phones.
//    - Every 'yes' part names a real pending approval in world.approvals for that (at, as).
// 3. Pass packages/screen-maker's createScreenChecker once K31 is built.
import { describe, expect, it } from 'vitest';
import type {
  CommandId,
  LiveScreen,
  MomentReason,
  PartName,
  ScreenQuery,
} from '../../../packages/protocol/src/index.ts';
import { COMMANDS, canonicalize, schemas } from '../../../packages/protocol/src/index.ts';
import { createScreenChecker } from '../../../packages/screen-maker/src/index.ts';
import { type LanternWorld, loadScreens, readRecorded, type ScreenMeta, worldDoor } from './built.ts';
import { checkScreenContract, momentFor } from './screen-check.ts';
import { checkCollectionParts, collectScreenFindings, resolvePointer } from './screen-parts.ts';

const RECORDED: ScreenMeta[] = loadScreens().filter((s) => typeof s.recorded === 'string');

type ScreenExpectation = {
  why: readonly MomentReason['kind'][];
  madeBy: 'rules' | 'model';
  parts: readonly PartName[];
  minChips?: number;
  minMadeFrom?: number;
  hasLastChange?: boolean;
};

const EXPECTED: Record<string, ScreenExpectation> = {
  LiveCall: { why: ['event_soon'], madeBy: 'rules', parts: ['choices', 'who', 'yes', 'working'], minChips: 3 },
  LiveWhy: { why: ['event_soon'], madeBy: 'rules', parts: ['choices', 'yes'], minMadeFrom: 3 },
  LiveDev: { why: ['ready'], madeBy: 'rules', parts: ['before_after', 'chart', 'yes', 'list', 'working'], minChips: 3 },
  LiveAsk: {
    why: ['asked', 'changed'],
    madeBy: 'model',
    parts: ['table'],
    minChips: 3,
    minMadeFrom: 3,
    hasLastChange: true,
  },
  PhoneLiveCab: { why: ['arriving'], madeBy: 'rules', parts: ['way', 'check_list'] },
  PhoneLiveWhy: { why: ['arriving'], madeBy: 'rules', parts: ['way', 'check_list'], minMadeFrom: 3 },
  PhoneLiveAlarm: { why: ['something_broke'], madeBy: 'rules', parts: ['chart', 'yes', 'note'], minChips: 2 },
  PhoneLiveAsk: { why: ['asked', 'changed'], madeBy: 'model', parts: ['number', 'table'] },
  PhoneLiveNight: { why: ['day_over'], madeBy: 'rules', parts: ['done_list', 'next'], minChips: 2 },
};

const runOptionalK31Checker = (screen: LiveScreen, meta: ScreenMeta, world: LanternWorld): void => {
  try {
    const checked = createScreenChecker({}).check(screen, momentFor(meta, world, screen));
    expect(checked.faults).toEqual([]);
    expect(checked.screen).not.toBeNull();
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('not built: K31')) throw error;
  }
};

const assertScreenMatchesMockup = (screen: LiveScreen, meta: ScreenMeta): void => {
  expect(screen.madeAt).toBeLessThanOrEqual(Date.parse(meta.at));
  const want = EXPECTED[meta.id];
  expect(want).toBeDefined();
  if (!want) return;

  expect(want.why).toContain(screen.why);
  expect(screen.madeBy).toBe(want.madeBy);
  const presentParts = new Set(screen.parts.map((p) => p.body.part));
  for (const part of want.parts) expect(presentParts.has(part)).toBe(true);
  if (want.minChips !== undefined) expect(screen.chips.length).toBeGreaterThanOrEqual(want.minChips);
  if (want.minMadeFrom !== undefined) expect(screen.madeFrom.length).toBeGreaterThanOrEqual(want.minMadeFrom);
  if (want.hasLastChange) {
    expect(screen.lastChange?.text.length).toBeGreaterThan(0);
    expect(screen.previousId).toBeDefined();
  }
};

const runScreenQueries = (
  screen: LiveScreen,
  meta: ScreenMeta,
  world: LanternWorld,
  queryWorld: (w: LanternWorld, q: ScreenQuery) => unknown,
): Record<string, unknown> => {
  const outputs: Record<string, unknown> = {};
  for (const [name, query] of Object.entries(screen.queries)) {
    const first = queryWorld(world, query);
    const second = queryWorld(world, query);
    expect(canonicalize(first)).toBe(canonicalize(second));
    const parsedOut = schemas.server.commands[query.command as CommandId].output.safeParse(first);
    expect(parsedOut.success, `${meta.id} query "${name}" (${query.command}) output matches schema`).toBe(true);
    outputs[name] = first;
  }
  return outputs;
};

const assertScreenBindings = (
  screen: LiveScreen,
  meta: ScreenMeta,
  world: LanternWorld,
  outputs: Readonly<Record<string, unknown>>,
): void => {
  const findings = collectScreenFindings(screen);
  for (const cmd of findings.commands) expect(cmd in COMMANDS, `${meta.id} command "${cmd}"`).toBe(true);
  for (const ref of findings.refs) expect(ref in world.items, `${meta.id} ref "${ref}"`).toBe(true);
  for (const ref of findings.calls)
    expect(world.phones[ref]?.length ?? 0, `${meta.id} call "${ref}"`).toBeGreaterThan(0);
  for (const id of findings.approvals) {
    expect(
      world.approvals.some((a) => a.id === id && a.status === 'pending'),
      `${meta.id} yes "${id}"`,
    ).toBe(true);
  }
  for (const fd of findings.fromData) {
    expect(fd.query in outputs, `${meta.id} query "${fd.query}"`).toBe(true);
    expect(fd.path.startsWith('/'), `${meta.id} path "${fd.path}"`).toBe(true);
    const value = resolvePointer(outputs[fd.query], fd.path);
    expect(value, `${meta.id} ${fd.query}:${fd.path}`).not.toBeUndefined();
    expect(value, `${meta.id} ${fd.query}:${fd.path}`).not.toBeNull();
  }
  expect(checkCollectionParts(screen, outputs, world)).toEqual([]);
};

describe('KIT-7', () => {
  it('lists all nine recorded live screens in design/screens.json', () => {
    expect(RECORDED).toHaveLength(9);
    expect(RECORDED.map((s) => s.id).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(RECORDED)('$id passes the contracts/protocol/screen.ts contract checker', async (meta) => {
    const { screen, faults } = checkScreenContract(readRecorded(meta.recorded ?? ''));
    expect(faults).toEqual([]);
    expect(screen).not.toBeNull();
    if (!screen) return;

    assertScreenMatchesMockup(screen, meta);
    const { makeLanternWorld } = await worldDoor();
    runOptionalK31Checker(screen, meta, makeLanternWorld({ at: Date.parse(meta.at), as: meta.as }));
  });

  it.each(RECORDED)('$id draws completely from the Lantern Events workspace alone', async (meta) => {
    const { makeLanternWorld, queryWorld } = await worldDoor();
    const { screen, faults } = checkScreenContract(readRecorded(meta.recorded ?? ''));
    expect(faults).toEqual([]);
    if (!screen) return;

    const world = makeLanternWorld({ at: Date.parse(meta.at), as: meta.as });
    const outputs = runScreenQueries(screen, meta, world, queryWorld);
    assertScreenBindings(screen, meta, world, outputs);
  });

  it('refuses non-read and unknown commands in queryWorld', async () => {
    const { makeLanternWorld, queryWorld } = await worldDoor();
    const world = makeLanternWorld();
    const writeQuery: ScreenQuery = { command: 'mail.send', args: {} };
    const unknownQuery: ScreenQuery = { command: 'madeup.read', args: {} };

    expect(() => queryWorld(world, writeQuery)).toThrow();
    expect(() => queryWorld(world, unknownQuery)).toThrow();
  });
});
