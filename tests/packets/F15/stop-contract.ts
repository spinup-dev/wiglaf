// OPS-9 "20 stops in the middle of work", on the real processes. The work is a /ready request that waits
// for a need, because that is the one piece of work that a program has before the later gates.
import { expect } from 'vitest';
import type { ProgramSpec } from './built.ts';
import { type Harness, PROGRAM_DB, readReady, startHarness } from './harness.ts';
import { probe, sleep } from './probe.ts';

const ROUNDS = 20;
/** The stop_grace_period of each program in deploy/single/compose.yaml. */
const GRACE_MS = { gateway: 30_000, actors: 60_000 };

const workIsUnderWay = async (harness: Harness): Promise<void> => {
  const deadline = Date.now() + 2_000;
  while (Date.now() < deadline) {
    if ((harness.fakes.bifrost?.waiting ?? 0) > 0) return;
    await sleep(5);
  }
  throw new Error(`${harness.program.id} /ready did not ask bifrost within 2 s\n${harness.handle.logs()}`);
};

const stopOnce = async (program: ProgramSpec, round: number): Promise<void> => {
  const harness = await startHarness(program);
  const { bifrost } = harness.fakes;
  try {
    bifrost?.hold();
    const request = probe(harness.port, '/ready');
    await workIsUnderWay(harness);

    const stopping = harness.handle.stop(GRACE_MS[program.id], round % 2 ? 'SIGTERM' : 'SIGINT');
    await sleep(round * 10); // the work ends a little later each time
    bifrost?.release();

    const answer = await request;
    const logs = harness.handle.logs();
    expect(answer.status, `round ${round}: the request was cut off (${answer.body})\n${logs}`).not.toBe(0);
    expect(typeof readReady(answer.body).ready, `round ${round}: a whole answer`).toBe('boolean');
    expect(await stopping, `round ${round}\n${harness.handle.logs()}`).toEqual({ code: 0, signal: null });
  } finally {
    await harness.close();
  }
};

const openConnections = (harness: Harness): string =>
  harness.db.server.scalar(
    PROGRAM_DB,
    `SELECT count(*) FROM pg_stat_activity WHERE datname = '${PROGRAM_DB}' AND usename = 'app_web'`,
  );

export async function twentyStops(program: ProgramSpec): Promise<void> {
  for (let round = 1; round <= ROUNDS; round += 1) await stopOnce(program, round);
}

/** A stop with nothing to wait for is quick, and hands its database connections back. */
export async function idleStop(program: ProgramSpec): Promise<void> {
  const harness = await startHarness(program);
  try {
    const began = Date.now();
    expect(await harness.handle.stop(GRACE_MS[program.id]), harness.handle.logs()).toEqual({ code: 0, signal: null });
    expect(Date.now() - began, 'an idle program stops in under 5 s').toBeLessThan(5_000);
    await expect.poll(() => openConnections(harness), { timeout: 10_000 }).toBe('0');
  } finally {
    await harness.close();
  }
}
