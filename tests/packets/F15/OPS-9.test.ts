// OPS-9 (contract, Vitest): the gateway and the actors start, say ready only while their needs are
// reachable, stop without losing a step, ship pinned images, and run the owner-only migrations that
// create the app_web sign-in and its three SET ROLE roles.
//
// The exact file/function/HTTP contract these cases drive is written at the top of ./built.ts.
// Before F15 is built every case fails with "not built: F15", before it touches Docker.
import { describe, it } from 'vitest';
import { PROGRAMS } from './built.ts';
import { composeLoaderContract } from './compose-contract.ts';
import { composeWiringContract, imageContract } from './image-contract.ts';
import { lateStepIsNeverHalf, lifecycleRounds, lostStepIsNotAClean } from './lifecycle-contract.ts';
import { migratesAsOwner, refusesUnprivilegedMigrate, runsEachMigrationOnce } from './migrate-contract.ts';
import { eachNeedTakenAway, startsAndReports } from './program-contract.ts';
import { idleStop, twentyStops } from './stop-contract.ts';

const MINUTE = 60_000;

describe('OPS-9 the migrations', () => {
  it('run as app_owner and make app_web, which can do nothing without a role', migratesAsOwner, 3 * MINUTE);
  it('run once each, also when a new one comes later', runsEachMigrationOnce, 3 * MINUTE);
  it('are refused to app_web', refusesUnprivilegedMigrate, 3 * MINUTE);
});

describe.each(PROGRAMS)('OPS-9 the program $id', (program) => {
  it('has a pinned image that matches compose.yaml', () => {
    imageContract(program);
    composeWiringContract(program);
  });
  it('reads its compose/ folder in the order of the names', () => composeLoaderContract(program));

  it('saves the step that runs, at each of 20 stops', () => lifecycleRounds(program));
  it('never does a late step by half', () => lateStepIsNeverHalf(program));
  it('does not call it a clean stop when a step was lost', () => lostStepIsNotAClean(program));

  it('starts, and reports /health and a checked /ready', () => startsAndReports(program), 3 * MINUTE);
  it('is not ready while any one need is away', () => eachNeedTakenAway(program), 5 * MINUTE);
  it('answers the request under way at each of 20 stops', () => twentyStops(program), 8 * MINUTE);
  it('stops at once when idle', () => idleStop(program), 3 * MINUTE);
});
