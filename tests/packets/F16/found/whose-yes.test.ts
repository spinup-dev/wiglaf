// Fault in packages/testkit/world/make/tasks.ts (signUp): one task state is made for everyone, so the yes that Dev is
// asked for counts for Meera at 11:40, and hers counts for Dev at 9:35.
// Rule: contracts/protocol/work.ts on TaskCounts ("Need you: an unclear act, a question, or a card that waits"), and
// SPEC.md 10.3, "The badge on Tasks counts all that waits for the person". The card isn't in that person's world at all.
import { describe, expect, it } from 'vitest';
import { ask, SCREEN_TIMES, worldAt } from './ask.ts';

describe('a card counts for the one who is asked', () => {
  it.each(['Meera', 'Dev', 'Lina'])('gives %s no task that waits for somebody else’s yes', (as) => {
    const wrong = SCREEN_TIMES.flatMap((time) => {
      const world = worldAt(time, as);
      const mine = new Set(ask(world, 'approvals.waiting', {}).map(({ id }) => id));
      return ask(world, 'tasks.list', {})
        .rows.filter(({ status, approvalId }) => status === 'needs_input' && approvalId && !mine.has(approvalId))
        .map(({ approvalId }) => `${time} ${approvalId}`);
    });
    expect(wrong).toEqual([]);
  });

  it('asks Meera for two things at 11:40, not three', () => {
    expect(ask(worldAt('11:40', 'Meera'), 'today.get', {}).counts.needYou).toBe(2);
  });
});
