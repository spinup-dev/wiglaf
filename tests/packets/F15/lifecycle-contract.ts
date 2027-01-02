// OPS-9 "20 stops in the middle of work", at the level where a G0 program owns the guarantee:
// its lifecycle tracks each step and shutdown waits for it. Real turns and their saved steps arrive
// in the K packets; here the step is a controlled promise that stands in for one saved unit of work.
// stop-contract.ts stops the real processes.
import { expect } from 'vitest';
import { type Lifecycle, lifecyclePath, openModule, type ProgramSpec } from './built.ts';

type Create = (options?: { graceMs?: number }) => Lifecycle;

const deferred = (): { promise: Promise<void>; resolve: () => void } => {
  let resolve = (): void => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

/** Long enough for everything that is ready to happen to have happened. */
const aMoment = (ms = 10): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const openLifecycle = async (program: ProgramSpec): Promise<Create> => {
  const module = await openModule<{ createLifecycle?: Create }>(lifecyclePath(program));
  expect(typeof module.createLifecycle, `${program.id}/src/lifecycle.ts exports createLifecycle`).toBe('function');
  return module.createLifecycle as Create;
};

/** One stop while two steps run, one of which will fail. `order` is what really happened, in order. */
const stopInTheMiddle = async (create: Create, round: number): Promise<void> => {
  const lifecycle = create({ graceMs: 5_000 });
  const order: string[] = [];
  lifecycle.onClose(() => {
    order.push('closed');
  });
  expect(lifecycle.stopping).toBe(false);

  const gate = deferred();
  const saves = lifecycle.runStep(`save-${round}`, async () => {
    await gate.promise;
    await aMoment(round % 4);
    order.push('saved');
    return round;
  });
  const fails = lifecycle.runStep(`fail-${round}`, async () => {
    await gate.promise;
    throw new Error('the step failed by itself');
  });
  const failed = expect(fails, 'a failing step tells its own caller').rejects.toThrow('the step failed by itself');

  // Two stops at once, as when a second signal comes. Neither may come back before the work is saved.
  const stops = [lifecycle.shutdown('SIGTERM'), lifecycle.shutdown('SIGINT')].map(async (stop) => {
    await stop;
    order.push('stopped');
  });
  await aMoment();
  expect(lifecycle.stopping).toBe(true);
  expect(order, `round ${round}: nothing closes or stops while a step runs`).toEqual([]);

  gate.resolve();
  await expect(saves).resolves.toBe(round);
  await failed;
  await Promise.all(stops);
  expect(order, `round ${round}`).toEqual(['saved', 'closed', 'stopped', 'stopped']);

  await lifecycle.shutdown('SIGTERM');
  expect(order.filter((what) => what === 'closed').length, `round ${round}: resources close once`).toBe(1);
};

export async function lifecycleRounds(program: ProgramSpec): Promise<void> {
  const create = await openLifecycle(program);
  for (let round = 1; round <= 20; round += 1) await stopInTheMiddle(create, round);
}

/** Work that arrives during a stop is refused before it begins or done before the close, never half. */
export async function lateStepIsNeverHalf(program: ProgramSpec): Promise<void> {
  const lifecycle = (await openLifecycle(program))({ graceMs: 5_000 });
  const order: string[] = [];
  lifecycle.onClose(() => {
    order.push('closed');
  });
  const gate = deferred();
  const first = lifecycle.runStep('first', () => gate.promise);
  const stopping = lifecycle.shutdown('SIGTERM');

  const late = (async () =>
    lifecycle.runStep('late', async () => {
      order.push('late began');
      await aMoment(30);
      order.push('late saved');
    }))().catch(() => order.push('late refused'));
  await aMoment();
  gate.resolve();
  await Promise.all([first, stopping, late]);
  const wholeWays = [
    ['late refused', 'closed'],
    ['late began', 'late saved', 'closed'],
  ];
  expect(wholeWays, 'refused, or whole before the close').toContainEqual(order);
}

/** When the time runs out with a step unfinished, the stop may not say that all went well. */
export async function lostStepIsNotAClean(program: ProgramSpec): Promise<void> {
  const lifecycle = (await openLifecycle(program))({ graceMs: 50 });
  const gate = deferred();
  const step = lifecycle.runStep('too long', () => gate.promise);
  const outcome = await Promise.race([
    lifecycle.shutdown('SIGTERM').then(
      () => 'a clean stop',
      () => 'a failed stop',
    ),
    aMoment(2_000).then(() => 'still waiting'),
  ]);
  gate.resolve();
  await step;
  expect(outcome).toBe('a failed stop');
}
