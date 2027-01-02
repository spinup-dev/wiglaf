// Faults in packages/testkit/world/make: at five times of design/screens.json the world says two things at once, or
// something else than design/story.json. Rule: KIT-7 (the screens draw "with data from the workspace alone"), the
// story's own "A screen's 'at' moves the clock and adds the events up to then", and the world's README:
// "A yes counts from the minute after it".
import { describe, expect, it } from 'vitest';
import { ask, worldAt } from './ask.ts';

const isWaiting = (time: string, as: string, id: string): boolean =>
  ask(worldAt(time, as), 'approvals.waiting', {}).some((card) => card.id === id);

describe('one minute, one truth', () => {
  // make/mail.ts (sent): the letter counts from 9:12, its yes from 9:13.
  it('has not sent the badge email at 9:12 while its card still waits', () => {
    const sent = ask(worldAt('09:12', 'Meera'), 'mail.threads', { show: 'sent' }).rows;
    const isSent = sent.some(({ subject }) => subject === 'Badges for March 14');
    expect(isSent && isWaiting('09:12', 'Meera', 'approval_badges')).toBe(false);
  });

  // make/tasks.ts (phaseOf): from 9:10 on the line of 9:10 is used for good, though the story has one for each state.
  it.each([
    ['09:35', 'Meera'],
    ['11:40', 'Dev'],
  ])('no longer runs checks at %s, when the sign-up fix waits for the yes of %s', (time, as) => {
    const { line, runs } = ask(worldAt(time, as), 'tasks.get', { taskId: 'task_sign_up' as never });
    expect([line, ...runs.map((run) => run.line)]).not.toContain('Running checks');
  });

  // make/records.ts (the table `budget`): the story's at1415 has flowers at ₹17,000, and so do two other tables here.
  it('has one price for the flowers at 14:15', () => {
    const world = worldAt('14:15', 'Meera');
    const baseId = 'base_march_launch' as never;
    const budget = ask(world, 'records.find', { baseId, table: 'budget', words: 'Flowers' }).rows[0];
    const unanswered = ask(world, 'records.find', { baseId, table: 'unanswered', words: 'Bloom' }).rows[0];
    expect(unanswered?.values.worth).toBe(17_000);
    expect(budget?.values.cost).toBe(unanswered?.values.worth);
  });

  // make/files.ts (stateAt): version 8 is back from 17:52, the yes counts from 17:53. The recorded PhoneLiveAlarm says
  // "Guest sign-up page, version 9" of the same file in the same minute.
  it('still has version 9 online at 17:52, while the card to go back waits', () => {
    expect(isWaiting('17:52', 'Dev', 'approval_go_back')).toBe(true);
    const page = worldAt('17:52', 'Dev').files.find(({ title }) => title === 'Guest sign-up page');
    expect(page?.version).toBe(9);
  });

  // make/tasks.ts (phaseOf): "Scout narrowed it to two" is a card of this same world, and "narrowedTo" in the story.
  it('no longer reads portfolio 4 of 9 at 21:40, when Scout has narrowed it to two', () => {
    const world = worldAt('21:40', 'Meera');
    expect(world.items['item://today/next/pick-the-photographer']?.lines[0]).toContain('Scout narrowed it to two');
    const scout = ask(world, 'tasks.get', { taskId: 'task_photographers' as never });
    expect(scout.line).not.toBe('Reading portfolio 4 of 9');
  });
});
