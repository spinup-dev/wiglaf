// OPS-9 process checks: both programs start, and /ready opens only while every need is reachable.
// Each need is taken away in turn, in both ways a need can go: nobody at the door, and somebody who says nothing.
import { expect } from 'vitest';
import type { NeedId, ProgramSpec } from './built.ts';
import { type Harness, readReady, startHarness } from './harness.ts';
import { probe, waitForProbe } from './probe.ts';

export async function startsAndReports(program: ProgramSpec): Promise<void> {
  const harness = await startHarness(program);
  try {
    const health = await probe(harness.port, '/health');
    expect(health.status, health.body).toBe(200);
    expect(JSON.parse(health.body)).toMatchObject({ ok: true });

    const answer = await probe(harness.port, '/ready');
    expect(answer.status, answer.body).toBe(200);
    const body = readReady(answer.body);
    expect(body.ready).toBe(true);
    for (const id of program.needs) expect(body.checks?.[id]?.ok, `checks.${id}.ok`).toBe(true);
  } finally {
    await harness.close();
  }
}

/** Not ready, and it says which need it is. It's still alive, so nobody restarts it for another's fault. */
const saysWhatIsAway = async (harness: Harness, away: NeedId): Promise<void> => {
  const { program, port, handle } = harness;
  const down = await waitForProbe(port, '/ready', {
    want: (answer) => answer.status === 503,
    timeoutMs: 30_000,
    logs: handle.logs,
    label: `${program.id} ready with ${away} away`,
  });
  const body = readReady(down.body);
  expect(body.ready).toBe(false);
  for (const need of program.needs) {
    expect(body.checks?.[need]?.ok, `with ${away} away, checks.${need}.ok`).toBe(need !== away);
  }
  expect(body.checks?.[away]?.error, `why ${away} is away`).toBeTruthy();
  const health = await probe(port, '/health');
  expect(health.status, `${program.id} is alive with ${away} away`).toBe(200);
};

const readyAgain = (harness: Harness, need: NeedId): Promise<unknown> =>
  waitForProbe(harness.port, '/ready', {
    want: (answer) => answer.status === 200,
    timeoutMs: 30_000,
    logs: harness.handle.logs,
    label: `${harness.program.id} ready after ${need} returned`,
  });

const databaseAway = async (harness: Harness): Promise<void> => {
  const { server } = harness.db;
  server.stop();
  try {
    await saysWhatIsAway(harness, 'database');
  } finally {
    server.start(); // the other tests use it too
  }
  await readyAgain(harness, 'database');
};

const fakeAway = async (harness: Harness, need: Exclude<NeedId, 'database'>): Promise<void> => {
  const fake = harness.fakes[need];
  if (!fake) throw new Error(`${need} has no fake`);
  await fake.down();
  await saysWhatIsAway(harness, need);
  await fake.up();
  await readyAgain(harness, need);

  fake.hold();
  await saysWhatIsAway(harness, need);
  fake.release();
  await readyAgain(harness, need);
};

export async function eachNeedTakenAway(program: ProgramSpec): Promise<void> {
  const harness = await startHarness(program);
  try {
    for (const need of program.needs) {
      if (need === 'database') await databaseAway(harness);
      else await fakeAway(harness, need);
    }
  } finally {
    await harness.close();
  }
}
