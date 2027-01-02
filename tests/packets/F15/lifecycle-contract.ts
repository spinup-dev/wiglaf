// OPS-9 "20 stops in the middle of work", at the level where a G0 program owns the guarantee:
// its lifecycle tracks each step and shutdown waits for it. Real turns and their saved steps arrive
// in the K packets; here the step is a controlled promise that stands in for one saved unit of work.
import { expect } from 'vitest';
import { type Lifecycle, lifecyclePath, openModule, type ProgramSpec } from './built.ts';

type LifecycleModule = { createLifecycle?: (options?: { graceMs?: number }) => Lifecycle };

const deferred = (): { promise: Promise<void>; resolve: () => void } => {
  let resolve = (): void => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

export async function lifecycleRounds(program: ProgramSpec): Promise<void> {
  const module = await openModule<LifecycleModule>(lifecyclePath(program));
  expect(typeof module.createLifecycle, `${program.id}/src/lifecycle.ts exports createLifecycle`).toBe('function');

  for (let i = 1; i <= 20; i += 1) {
    const lifecycle = module.createLifecycle?.({ graceMs: 5_000 });
    if (!lifecycle) throw new Error('createLifecycle returned nothing');

    let saved = false;
    let closes = 0;
    lifecycle.onClose(() => {
      closes += 1;
    });

    const gate = deferred();
    const step = lifecycle.runStep(`step-${i}`, async () => {
      await gate.promise;
      saved = true;
      return i;
    });

    // The stop arrives while the step is still running.
    const stopping = lifecycle.shutdown('SIGTERM');
    await Promise.resolve();
    expect(lifecycle.stopping).toBe(true);
    gate.resolve();

    await expect(step).resolves.toBe(i);
    await stopping;
    expect(saved, `round ${i}: the step finished and saved`).toBe(true);
    expect(closes, `round ${i}: resources close once`).toBe(1);

    // A second stop changes nothing and never closes resources twice.
    await lifecycle.shutdown('SIGTERM');
    expect(closes, `round ${i}: shutdown is idempotent`).toBe(1);
  }
}
