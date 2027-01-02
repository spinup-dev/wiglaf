// OPS-9 process checks: both programs start, /ready opens only when every need is reachable, each
// need can be taken away and restored in turn, and SIGTERM drains the process with its pool closed.
import { expect } from 'vitest';
import { type ProgramSpec, programOf } from './built.ts';
import { type Harness, PROGRAM_DB, readReady, startHarness } from './harness.ts';
import { probe, sleep, waitForProbe } from './probe.ts';

export async function startsAndReports(program: ProgramSpec): Promise<void> {
  const harness = await startHarness(program);
  try {
    const health = await probe(harness.port, '/health');
    expect(health.status, health.body).toBe(200);

    const answer = await probe(harness.port, '/ready');
    expect(answer.status, answer.body).toBe(200);
    const body = readReady(answer.body);
    expect(body.ready).toBe(true);
    for (const id of program.needs) {
      const check = body.checks?.[id];
      expect(check, `ready body names check ${id}`).toBeTruthy();
      const ok = typeof check === 'boolean' ? check : check?.ok;
      expect(ok, `checks.${id}.ok is true while the need is up`).toBe(true);
    }
  } finally {
    await harness.close();
  }
}

export async function eachNeedTakenAway(program: ProgramSpec): Promise<void> {
  const harness = await startHarness(program);
  try {
    for (const need of program.needs) {
      if (need === 'database') harness.db.server.stop();
      else await harness.fakes[need]?.down();

      const down = await waitForProbe(harness.port, '/ready', {
        want: (answer) => answer.status === 503,
        timeoutMs: 30_000,
        logs: harness.handle.logs,
        label: `${program.id} ready with ${need} away`,
      });
      const body = readReady(down.body);
      expect(body.ready).toBe(false);
      const check = body.checks?.[need];
      const ok = typeof check === 'boolean' ? check : check?.ok;
      expect(ok, `with ${need} away, checks.${need}.ok is false`).toBe(false);

      if (need === 'database') harness.db.server.start();
      else await harness.fakes[need]?.up();

      await waitForProbe(harness.port, '/ready', {
        want: (answer) => answer.status === 200,
        timeoutMs: 60_000,
        logs: harness.handle.logs,
        label: `${program.id} ready after ${need} returned`,
      });
    }
  } finally {
    // A failed stop must not leave the shared database down for the next scenario or the shutdown.
    try {
      harness.db.server.start();
    } catch {
      // already running
    }
    await harness.close();
  }
}

type Burst = { statuses: number[]; stop: () => Promise<void> };

const burst = (port: number): Burst => {
  const statuses: number[] = [];
  let on = true;
  const running = (async () => {
    while (on) {
      const answer = await probe(port, '/health');
      statuses.push(answer.status);
      await sleep(20);
    }
  })();
  return {
    statuses,
    stop: async () => {
      on = false;
      await running;
    },
  };
};

const waitForNoAppWebConnections = async (harness: Harness): Promise<void> => {
  const deadline = Date.now() + 20_000;
  let count = -1;
  while (Date.now() < deadline) {
    count = Number(
      harness.db.server.scalar(
        PROGRAM_DB,
        `SELECT count(*) FROM pg_stat_activity WHERE datname = '${PROGRAM_DB}' AND usename = 'app_web'`,
      ),
    );
    if (count === 0) return;
    await sleep(250);
  }
  throw new Error(`app_web connections stayed open after shutdown: ${count}`);
};

export async function stopsBothPrograms(): Promise<void> {
  const gatewaySpec = programOf('gateway');
  const actorsSpec = programOf('actors');
  const [gateway, actors] = await Promise.all([startHarness(gatewaySpec), startHarness(actorsSpec)]);
  const gatewayBurst = burst(gateway.port);
  const actorsBurst = burst(actors.port);
  await sleep(400); // requests are in flight when the signals arrive

  try {
    const [gatewayStop, actorsStop] = await Promise.all([gateway.handle.stop(30_000), actors.handle.stop(60_000)]);
    expect(gatewayStop.code, gateway.handle.logs()).toBe(0);
    expect(actorsStop.code, actors.handle.logs()).toBe(0);

    await gatewayBurst.stop();
    await actorsBurst.stop();
    const served = [...gatewayBurst.statuses, ...actorsBurst.statuses].filter((status) => status !== 0);
    expect(
      served.some((status) => status === 200),
      'the burst reached the programs',
    ).toBe(true);
    expect(
      served.some((status) => status >= 500),
      'no request ended as a server error',
    ).toBe(false);

    await waitForNoAppWebConnections(gateway);
  } finally {
    await gatewayBurst.stop().catch(() => {});
    await actorsBurst.stop().catch(() => {});
    await Promise.all([gateway.close(), actors.close()]);
  }
}
