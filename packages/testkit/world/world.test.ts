import { expect, test } from 'vitest';
import { momentOf } from './clock.ts';
import { makeLanternWorld } from './index.ts';

const MOMENTS = ['07:30', '08:20', '09:10', '09:12', '09:35', '10:20', '11:40', '14:15', '17:52', '21:40', 'Fri 10:48'];
const refsIn = (value: unknown): string[] => JSON.stringify(value).match(/item:\/\/[^"\\]+/g) ?? [];

test.each(MOMENTS.flatMap((time) => ['Meera', 'Dev', null].map((as) => [time, as] as const)))(
  'at %s, for %s, everything that is pointed at is there',
  (time, as) => {
    const { items, phones, approvals, ...world } = makeLanternWorld({ at: momentOf(time), as });
    const ids = new Set(approvals.map(({ id }) => id));
    const asked = world.tasks.filter(({ approvalId }) => approvalId && !ids.has(approvalId));
    // Anyone may be told that a thing exists only if they can open it, and a card waits for the one who is asked.
    expect([...refsIn(world), ...Object.keys(phones)].filter((ref) => !(ref in items))).toEqual([]);
    expect(asked).toEqual([]);
  },
);

test('the badge card has the hash that the contracts work out', () => {
  const [badges] = makeLanternWorld().approvals;
  expect(badges?.argsHash).toBe('dd30d1b1eed69a6733fa8c3bfa6bff822b00be005d8c0da363800a43bbe324ad');
});

test('a yes counts from the minute after it, because the story tells time in minutes', () => {
  const badgeAt = (time: string) => makeLanternWorld({ at: momentOf(time) }).approvals[0]?.status;
  expect(['09:08', '09:09', '09:12', '09:13'].map(badgeAt)).toEqual([undefined, 'pending', 'pending', 'approved']);
});

test('nobody else reads what is Meera’s', () => {
  for (const as of ['Dev', 'Lina', 'a new person', null]) {
    const world = makeLanternWorld({ as });
    expect([world.mail, world.calendar, world.chat, world.memory, world.activity, world.approvals]).toEqual(
      Array.from({ length: 6 }, () => []),
    );
    expect(Object.keys(world.items).filter((ref) => /^item:\/\/(mail|calendar|memory)\//.test(ref))).toEqual([]);
  }
});

test('a person is known by the first name or the whole one', () => {
  expect(makeLanternWorld({ as: 'Dev Shah' })).toEqual(makeLanternWorld({ as: 'Dev' }));
});

test('the sign-up fix goes its way through the day, for each of the two', () => {
  const statusFor = (as: string) =>
    ['08:14', '08:15', '09:10', '09:35', '09:41', '10:20', '11:40', '12:00'].map(
      (time) => makeLanternWorld({ at: momentOf(time), as }).tasks.find(({ id }) => id === 'task_sign_up')?.status,
    );
  const [before, works, asks, done] = [undefined, 'working', 'needs_input', 'resolved'];
  expect(statusFor('Meera')).toEqual([before, works, works, asks, asks, works, works, done]);
  const looks = 'ready_for_review';
  expect(statusFor('Dev')).toEqual([before, before, before, before, before, looks, asks, done]);
});

test('no line of the sign-up fix tells of a yes while its card still waits', () => {
  const at = (time: string, as: string) => {
    const { tasks, approvals } = makeLanternWorld({ at: momentOf(time), as });
    const line = tasks.find(({ id }) => id === 'task_sign_up')?.line;
    return [line, approvals.some(({ status }) => status === 'pending')];
  };
  expect(at('09:41', 'Meera')).toEqual(['Meera tries it on Fixer’s computer', true]);
  expect(at('11:45', 'Dev')).toEqual(['Dev is asked to put it live', true]);
  expect(at('11:46', 'Dev')).toEqual(['Dev puts it live as version 8', false]);
});

test('in the evening Scout reads no portfolios, neither in his task nor in his browser', () => {
  const words = (time: string) => JSON.stringify(makeLanternWorld({ at: momentOf(time) }));
  expect(words('14:15')).toContain('4 of 9');
  expect(words('21:40')).not.toContain('4 of 9');
  const scout = makeLanternWorld({ at: momentOf('21:40') }).tasks.find(({ id }) => id === 'task_photographers');
  expect(scout?.steps.map(({ state }) => state)).toEqual(['done', 'done', 'done', 'done', 'now']);
});

test('going back at 17:52 puts version 8 online again', () => {
  const versionAt = (time: string) =>
    makeLanternWorld({ at: momentOf(time), as: 'Dev' }).files.find(({ id }) => id === 'file_guest-sign-up')?.version;
  expect(['09:10', '11:45', '11:46', '17:44', '17:52', '17:53'].map(versionAt)).toEqual([7, 7, 8, 9, 9, 8]);
});

test('a phone number in the world is nobody’s', () => {
  for (const number of Object.values(makeLanternWorld().phones)) expect(number).toMatch(/^\+91 0/);
});
