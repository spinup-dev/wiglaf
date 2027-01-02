// The same story again and again, and each time the process dies one call later, until it gets through alive.
import { expect } from 'vitest';
import { until } from './power.ts';
import type { Life, World } from './world.ts';

interface Story<T> {
  /** A world with everything in it that the story needs. */
  before(): Promise<{ world: World; life: Life; what: T }>;
  /** What is under way when the process dies. It may never answer. */
  act(at: { world: World; life: Life; what: T }): Promise<unknown>;
  /** Nothing more would happen in this life. */
  isDone(at: { world: World; what: T }): boolean;
  /** A new life on the same file, and what must hold then. `died` says after which call, for the message of a failure. */
  after(at: { world: World; life: Life; what: T; died: string }): Promise<void>;
}
/** The same for the waking itself, when the process has done nothing else yet. */
export const atEachCallOfWaking = async (
  before: () => World,
  after: (world: World, died: string) => void,
): Promise<void> => {
  for (let n = 1; n <= MOST_CALLS; n += 1) {
    const world = before();
    const { power } = await world.wake((fresh) => fresh.dieAtCall(n));
    const died = `after call ${n - 1}, ${power.calls.at(-1) ?? 'nothing'}`;
    const gotThrough = !power.isCut;
    await world.wake();
    after(world, died);
    if (!gotThrough) continue;
    expect(n, 'places where the process can die').toBeGreaterThan(2);
    return;
  }
  throw new Error(`Waking takes more than ${MOST_CALLS} calls of a door`);
};
const MOST_CALLS = 2_000;

export const atEachCall = async <T>(story: Story<T>): Promise<void> => {
  for (let n = 1; n <= MOST_CALLS; n += 1) {
    const at = await story.before();
    const { power } = at.life;
    const already = power.calls.length;
    power.dieAtCall(n);
    let isAnswered = false;
    const acted = story.act(at).then(() => {
      isAnswered = true;
    });
    await until('the process died, or got through', () => power.isCut || (isAnswered && story.isDone(at)));
    const gotThrough = !power.isCut;
    if (gotThrough) await acted;
    const died = gotThrough
      ? 'after everything, before the answer arrived'
      : `after call ${n - 1}, ${power.calls.at(-1)}`;
    const life = await at.world.wake();
    await story.after({ ...at, life, died });
    if (!gotThrough) continue;
    expect(power.calls.length - already, 'places where the process can die').toBeGreaterThan(1);
    return;
  }
  throw new Error(`The story takes more than ${MOST_CALLS} calls of a door`);
};
