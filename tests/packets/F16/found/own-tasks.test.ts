// Fault in packages/testkit/world/make-world.ts (makeLists) and make/schedule.ts (makeDays).
// Rule: contracts/protocol/commands.ts, "Without an actorKey it runs in the person's own agent", and SPEC.md section 4:
// tasks and schedules are in each agent's own SQLite. A Watch has one `personId`, and the world's README says that the
// schedule is Meera's and "nobody else has any". Dev and Lina get Meera's tasks with their notes, and her week of runs.
import { describe, expect, it } from 'vitest';
import { ask, COLLEAGUES, SCREEN_TIMES, worldAt } from './ask.ts';

/** LiveDev says "Fixer finished “Fix the sign-up form”" to Dev, who reviews it. So that one task may be his too. */
const DEVS_TOO = 'task_sign_up';

describe('what Meera asked for stays with Meera', () => {
  it.each(COLLEAGUES)('lists none of her tasks for %s', (as) => {
    const seen = SCREEN_TIMES.flatMap((time) => {
      const world = worldAt(time, as);
      return (['now', 'up_next', 'done'] as const).flatMap((show) => ask(world, 'tasks.list', { show }).rows);
    });
    const meeras = seen.filter(
      ({ id, startedBy }) =>
        startedBy.kind === 'person' && startedBy.id === 'user_meera' && !(as === 'Dev' && id === DEVS_TOO),
    );
    expect([...new Set(meeras.map(({ title }) => title))]).toEqual([]);
  });

  it.each(COLLEAGUES)('draws none of her own runs in the week of %s', (as) => {
    const week = ask(worldAt('09:10', as), 'schedule.day', { from: '2027-01-04', days: 5 });
    const hers = worldAt('09:10', 'Meera').watches.map(({ title }) => title);
    expect([...new Set(week.map(({ title }) => title))].filter((title) => hers.includes(title))).toEqual([]);
  });
});
