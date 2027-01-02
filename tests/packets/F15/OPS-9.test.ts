// OPS-9 (contract, Vitest): the gateway and the actors start, say ready only while their needs are
// reachable, stop without losing a step, ship pinned images, and run the owner-only migrations that
// create the app_web sign-in and its three SET ROLE roles.
//
// The exact file/function/HTTP contract these cases drive is written at the top of ./built.ts.
// Before F15 is built every case fails with "not built: F15" (or a failed expectation); the gate
// checks that first line. Postgres cases use the same ephemeral Docker container approach as F03.
import { describe, expect, it } from 'vitest';
import { mainEntry, migrateEntry, programOf } from './built.ts';
import { composeLoaderContract } from './compose-contract.ts';
import { composeWiringContract, imageContract } from './image-contract.ts';
import { lifecycleRounds } from './lifecycle-contract.ts';
import { migratesOnceAsOwner, refusesUnprivilegedMigrate } from './migrate-contract.ts';
import { eachNeedTakenAway, startsAndReports, stopsBothPrograms } from './program-contract.ts';

const gateway = programOf('gateway');
const actors = programOf('actors');

describe('OPS-9 the two programs', () => {
  it('have a runnable main entry (src/main.ts, built to dist/main.js)', () => {
    expect(mainEntry(gateway)).toContain('services/gateway');
    expect(mainEntry(actors)).toContain('services/actors');
  });

  it('the gateway image is pinned, runs main and migrate, and matches compose', () => {
    imageContract(gateway);
    composeWiringContract(gateway);
  });

  it('the actors image is pinned, runs main, and matches compose', () => {
    imageContract(actors);
    composeWiringContract(actors);
  });

  it('the gateway compose.ts reads its compose/ folder in filename order', async () => {
    await composeLoaderContract(gateway);
  });

  it('the actors compose.ts reads its compose/ folder in filename order', async () => {
    await composeLoaderContract(actors);
  });

  it('the gateway lifecycle survives 20 stops in the middle of a step', async () => {
    await lifecycleRounds(gateway);
  }, 60_000);

  it('the actors lifecycle survives 20 stops in the middle of a step', async () => {
    await lifecycleRounds(actors);
  }, 60_000);

  it('migrations run once as app_owner and create app_web with the three roles', async () => {
    migrateEntry(); // fail before any container when the command is not built
    await migratesOnceAsOwner();
  }, 150_000);

  it('the unprivileged app_web sign-in cannot migrate the schema', async () => {
    migrateEntry();
    await refusesUnprivilegedMigrate();
  }, 120_000);

  it('the gateway starts and reports /health and a checked /ready', async () => {
    await startsAndReports(gateway);
  }, 120_000);

  it('the actors start and report /health and a checked /ready', async () => {
    await startsAndReports(actors);
  }, 120_000);

  it('gateway: each need taken away in turn flips /ready, and return restores it', async () => {
    await eachNeedTakenAway(gateway);
  }, 240_000);

  it('actors: each need taken away in turn flips /ready, and return restores it', async () => {
    await eachNeedTakenAway(actors);
  }, 240_000);

  it('both programs stop during work with exit 0 and close their database pool', async () => {
    await stopsBothPrograms();
  }, 180_000);
});
